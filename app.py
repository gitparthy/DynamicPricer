import logging
from flask import Flask, request, jsonify
from flask_cors import CORS
from database.db_config import fetch_one, fetch_all, execute_write
from backend.pricing_engine import price_product, price_all_products

# ─── Setup ───────────────────────────────────────────────────────────────────
app = Flask(__name__)
CORS(app)
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("app")


def ok(data, status=200):  return jsonify({"status": "success", "data": data}), status
def err(msg, status=400):  return jsonify({"status": "error",   "message": msg}),  status


# ─── Health ──────────────────────────────────────────────────────────────────

@app.route("/api/health", methods=["GET"])
def health():
    return ok({"ok": True})


# ─── Categories ──────────────────────────────────────────────────────────────

@app.route("/api/categories", methods=["GET"])
def list_categories():
    return ok(fetch_all("SELECT * FROM categories ORDER BY category_name"))


@app.route("/api/categories", methods=["POST"])
def create_category():
    body = request.get_json(force=True)
    if "category_name" not in body:
        return err("Missing category_name")
    cid = execute_write(
        "INSERT INTO categories (category_name) VALUES (%s)",
        (body["category_name"],)
    )
    return ok({"category_id": cid}, 201)


# ─── Products ────────────────────────────────────────────────────────────────

@app.route("/api/products", methods=["GET"])
def list_products():
    rows = fetch_all("""
        SELECT p.*,
               c.category_name,
               (SELECT demand_score FROM demand_metrics WHERE product_id = p.product_id ORDER BY recorded_at DESC LIMIT 1) AS demand_score,
               (SELECT supply_score FROM supply_metrics  WHERE product_id = p.product_id ORDER BY recorded_at DESC LIMIT 1) AS supply_score
        FROM products p
        JOIN categories c ON p.category_id = c.category_id
        WHERE p.is_active = 1
        ORDER BY p.name
    """)
    return ok(rows)


@app.route("/api/products/<int:pid>", methods=["GET"])
def get_product(pid):
    row = fetch_one("""
        SELECT p.*, c.category_name
        FROM products p
        JOIN categories c ON p.category_id = c.category_id
        WHERE p.product_id = %s
    """, (pid,))
    if not row:
        return err("Product not found", 404)
    return ok(row)


@app.route("/api/products", methods=["POST"])
def create_product():
    body = request.get_json(force=True)
    required = ("name", "category_id", "base_price", "min_price", "max_price", "inventory")
    if not all(k in body for k in required):
        return err(f"Missing fields. Required: {list(required)}")

    base = float(body["base_price"])
    pid  = execute_write("""
        INSERT INTO products (name, category_id, base_price, current_price, min_price, max_price, inventory)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
    """, (
        body["name"], int(body["category_id"]),
        base, base,
        float(body["min_price"]), float(body["max_price"]),
        int(body["inventory"])
    ))

    # Seed initial metrics
    execute_write("INSERT INTO demand_metrics (product_id, demand_score) VALUES (%s, 50.00)", (pid,))
    execute_write("INSERT INTO supply_metrics  (product_id, supply_score)  VALUES (%s, 50.00)", (pid,))
    execute_write(
        "INSERT INTO inventory_logs (product_id, prev_stock, updated_stock, reason) VALUES (%s, 0, %s, 'Initial stock')",
        (pid, int(body["inventory"]))
    )
    return ok({"product_id": pid}, 201)


@app.route("/api/products/<int:pid>", methods=["DELETE"])
def delete_product(pid):
    row = fetch_one("SELECT product_id FROM products WHERE product_id = %s", (pid,))
    if not row:
        return err("Product not found", 404)
    execute_write("UPDATE products SET is_active = 0 WHERE product_id = %s", (pid,))
    return ok({"deleted": pid})


# ─── Users ───────────────────────────────────────────────────────────────────

@app.route("/api/users", methods=["GET"])
def list_users():
    rows = fetch_all("""
        SELECT u.*, r.role_name
        FROM users u
        JOIN roles r ON u.role_id = r.role_id
        ORDER BY u.name
    """)
    return ok(rows)


@app.route("/api/users", methods=["POST"])
def create_user():
    body = request.get_json(force=True)
    if not body.get("name") or not body.get("email"):
        return err("Missing name or email")
    uid = execute_write("""
        INSERT INTO users (name, email, password_hash, role_id, location, user_type)
        VALUES (%s, %s, 'hash', %s, %s, %s)
    """, (
        body["name"], body["email"],
        int(body.get("role_id", 3)),
        body.get("location", "Unknown"),
        body.get("user_type", "new")
    ))
    return ok({"user_id": uid}, 201)


@app.route("/api/roles", methods=["GET"])
def list_roles():
    return ok(fetch_all("SELECT * FROM roles"))


# ─── Transactions ────────────────────────────────────────────────────────────

@app.route("/api/transactions", methods=["GET"])
def list_txns():
    rows = fetch_all("""
        SELECT t.*, p.name AS product_name, u.name AS user_name
        FROM transactions t
        JOIN products p ON t.product_id = p.product_id
        JOIN users    u ON t.user_id    = u.user_id
        ORDER BY t.txn_time DESC
    """)
    return ok(rows)


@app.route("/api/transactions", methods=["POST"])
def record_txn():
    body = request.get_json(force=True)
    required = ("user_id", "product_id", "price_charged", "quantity")
    if not all(k in body for k in required):
        return err(f"Missing fields. Required: {list(required)}")

    product = fetch_one("SELECT inventory FROM products WHERE product_id = %s", (body["product_id"],))
    if not product:
        return err("Product not found", 404)
    if int(product["inventory"]) < int(body["quantity"]):
        return err("Insufficient inventory")

    tid = execute_write("""
        INSERT INTO transactions (user_id, product_id, price_charged, quantity)
        VALUES (%s, %s, %s, %s)
    """, (body["user_id"], body["product_id"], body["price_charged"], body["quantity"]))

    # Reduce inventory
    prev = int(product["inventory"])
    new_stock = prev - int(body["quantity"])
    execute_write(
        "UPDATE products SET inventory = %s WHERE product_id = %s",
        (new_stock, body["product_id"])
    )
    execute_write(
        "INSERT INTO inventory_logs (product_id, prev_stock, updated_stock, reason) VALUES (%s, %s, %s, 'Sale')",
        (body["product_id"], prev, new_stock)
    )
    return ok({"txn_id": tid}, 201)


# ─── Pricing Rules ────────────────────────────────────────────────────────────

@app.route("/api/rules", methods=["GET"])
def list_rules():
    return ok(fetch_all("SELECT * FROM pricing_rules ORDER BY created_at DESC"))


@app.route("/api/rules", methods=["POST"])
def create_rule():
    body = request.get_json(force=True)
    if not body.get("rule_name"):
        return err("Missing rule_name")
    rid = execute_write("""
        INSERT INTO pricing_rules (rule_name, demand_weight, supply_weight, competitor_weight, inventory_weight, is_active)
        VALUES (%s, %s, %s, %s, %s, %s)
    """, (
        body["rule_name"],
        float(body.get("demand_weight",     0.50)),
        float(body.get("supply_weight",     0.20)),
        float(body.get("competitor_weight", 0.30)),
        float(body.get("inventory_weight",  0.10)),
        1
    ))
    # Deactivate all other rules, set only this as active
    execute_write("UPDATE pricing_rules SET is_active = 0 WHERE rule_id != %s", (rid,))
    return ok({"rule_id": rid}, 201)


@app.route("/api/rules/<int:rid>/activate", methods=["POST"])
def activate_rule(rid):
    execute_write("UPDATE pricing_rules SET is_active = 0")
    execute_write("UPDATE pricing_rules SET is_active = 1 WHERE rule_id = %s", (rid,))
    return ok({"activated": rid})


@app.route("/api/rules/<int:rid>", methods=["DELETE"])
def delete_rule(rid):
    execute_write("DELETE FROM pricing_rules WHERE rule_id = %s", (rid,))
    return ok({"deleted": rid})


# ─── Metrics ─────────────────────────────────────────────────────────────────

@app.route("/api/metrics/demand/<int:pid>", methods=["POST"])
def update_demand(pid):
    body  = request.get_json(force=True)
    score = float(body.get("demand_score", 50))
    execute_write(
        "INSERT INTO demand_metrics (product_id, demand_score) VALUES (%s, %s)",
        (pid, score)
    )
    return ok({"success": True})


@app.route("/api/metrics/supply/<int:pid>", methods=["POST"])
def update_supply(pid):
    body  = request.get_json(force=True)
    score = float(body.get("supply_score", 50))
    execute_write(
        "INSERT INTO supply_metrics (product_id, supply_score) VALUES (%s, %s)",
        (pid, score)
    )
    return ok({"success": True})


# ─── Competitor Prices ────────────────────────────────────────────────────────

@app.route("/api/competitor-prices", methods=["GET"])
def list_competitor_prices():
    rows = fetch_all("""
        SELECT cp.*, p.name AS product_name
        FROM competitor_prices cp
        JOIN products p ON cp.product_id = p.product_id
        ORDER BY cp.recorded_at DESC
    """)
    return ok(rows)


@app.route("/api/competitor-prices", methods=["POST"])
def add_competitor_price():
    body = request.get_json(force=True)
    required = ("product_id", "competitor_name", "competitor_price")
    if not all(k in body for k in required):
        return err(f"Missing fields. Required: {list(required)}")
    cid = execute_write("""
        INSERT INTO competitor_prices (product_id, competitor_name, competitor_price)
        VALUES (%s, %s, %s)
    """, (body["product_id"], body["competitor_name"], float(body["competitor_price"])))
    return ok({"comp_id": cid}, 201)


@app.route("/api/competitor-prices/<int:cid>", methods=["DELETE"])
def delete_competitor_price(cid):
    execute_write("DELETE FROM competitor_prices WHERE comp_id = %s", (cid,))
    return ok({"deleted": cid})


# ─── Pricing Engine ───────────────────────────────────────────────────────────

@app.route("/api/pricing/run/<int:pid>", methods=["POST"])
def reprice_product(pid):
    result = price_product(pid)
    if not result:
        return err("Product not found", 404)
    return ok(result)


@app.route("/api/pricing/run-all", methods=["POST"])
def reprice_all():
    results = price_all_products()
    return ok({
        "message":          f"Repriced {len(results)} products",
        "products_updated": len(results),
        "results":          results
    })


# ─── Dashboard ────────────────────────────────────────────────────────────────

@app.route("/api/dashboard/summary", methods=["GET"])
def dashboard_summary():
    stats = fetch_one("""
        SELECT
            (SELECT COUNT(*)                         FROM products     WHERE is_active = 1)     AS total_products,
            (SELECT AVG(current_price)               FROM products     WHERE is_active = 1)     AS avg_price,
            (SELECT SUM(price_charged * quantity)    FROM transactions)                         AS total_revenue,
            (SELECT COUNT(*)                         FROM transactions)                         AS total_sales,
            (SELECT COUNT(*)                         FROM products     WHERE inventory < 10 AND is_active = 1) AS low_stock
    """)

    revenue_chart = fetch_all("""
        SELECT DATE(txn_time) AS day, SUM(price_charged * quantity) AS revenue
        FROM transactions
        GROUP BY DATE(txn_time)
        ORDER BY day ASC
        LIMIT 30
    """)

    recent_logs = fetch_all("""
        SELECT l.*, p.name AS product_name
        FROM dynamic_price_logs l
        JOIN products p ON l.product_id = p.product_id
        ORDER BY l.created_at DESC
        LIMIT 20
    """)

    low_stock_items = fetch_all("""
        SELECT name, inventory, current_price
        FROM products
        WHERE inventory < 10 AND is_active = 1
        ORDER BY inventory ASC
    """)

    top_products = fetch_all("""
        SELECT p.name, SUM(t.quantity) AS units_sold, SUM(t.price_charged * t.quantity) AS revenue
        FROM transactions t
        JOIN products p ON t.product_id = p.product_id
        GROUP BY p.product_id, p.name
        ORDER BY revenue DESC
        LIMIT 5
    """)

    return ok({
        "kpis": {
            "revenue":        float(stats["total_revenue"] or 0),
            "avg_price":      round(float(stats["avg_price"] or 0), 2),
            "sales_count":    stats["total_sales"] or 0,
            "low_stock":      stats["low_stock"] or 0,
            "products_count": stats["total_products"] or 0,
        },
        "revenue_chart":   revenue_chart,
        "recent_logs":     recent_logs,
        "low_stock_items": low_stock_items,
        "top_products":    top_products,
    })


# ─── Price History ─────────────────────────────────────────────────────────────

@app.route("/api/price-history", methods=["GET"])
def price_history():
    pid = request.args.get("product_id")
    if pid:
        rows = fetch_all("""
            SELECT l.*, p.name AS product_name
            FROM dynamic_price_logs l
            JOIN products p ON l.product_id = p.product_id
            WHERE l.product_id = %s
            ORDER BY l.created_at DESC
        """, (int(pid),))
    else:
        rows = fetch_all("""
            SELECT l.*, p.name AS product_name
            FROM dynamic_price_logs l
            JOIN products p ON l.product_id = p.product_id
            ORDER BY l.created_at DESC
            LIMIT 100
        """)
    return ok(rows)


# ─── Inventory Logs ───────────────────────────────────────────────────────────

@app.route("/api/inventory-logs", methods=["GET"])
def inventory_logs():
    rows = fetch_all("""
        SELECT il.*, p.name AS product_name
        FROM inventory_logs il
        JOIN products p ON il.product_id = p.product_id
        ORDER BY il.changed_at DESC
        LIMIT 50
    """)
    return ok(rows)


# ─── Entrypoint ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5001, debug=True)
