"""
DynamicPricer — Pricing Engine
Pure rule-based dynamic pricing. No AI, no neural nets.
"""

import logging
from database.db_config import fetch_one, fetch_all, execute_write

logger = logging.getLogger("pricing_engine")


def get_demand_score(product_id: int) -> float:
    row = fetch_one(
        "SELECT demand_score FROM demand_metrics WHERE product_id = %s ORDER BY recorded_at DESC LIMIT 1",
        (product_id,)
    )
    return float(row["demand_score"]) if row else 50.0


def get_supply_score(product_id: int) -> float:
    row = fetch_one(
        "SELECT supply_score FROM supply_metrics WHERE product_id = %s ORDER BY recorded_at DESC LIMIT 1",
        (product_id,)
    )
    return float(row["supply_score"]) if row else 50.0


def get_competitor_avg(product_id: int) -> float:
    row = fetch_one(
        "SELECT AVG(competitor_price) AS avg_price FROM competitor_prices WHERE product_id = %s",
        (product_id,)
    )
    return float(row["avg_price"]) if row and row["avg_price"] else 0.0


def get_active_rule() -> dict | None:
    return fetch_one("SELECT * FROM pricing_rules WHERE is_active = 1 ORDER BY rule_id DESC LIMIT 1")


def price_product(product_id: int) -> dict | None:
    """
    Calculate and apply a new price for a product.
    
    Algorithm:
      - Demand score > 50  → price goes UP   (high demand)
      - Demand score < 50  → price goes DOWN  (low demand)
      - Supply score > 50  → price goes DOWN  (lots of supply)
      - Supply score < 50  → price goes UP    (scarce supply)
      - Competitor avg set → nudge price toward competitor avg
      - Inventory < 10     → small urgency surcharge
    
    All adjustments are weighted by the active pricing rule.
    Final price is clamped to [min_price, max_price].
    """
    product = fetch_one(
        "SELECT * FROM products WHERE product_id = %s AND is_active = 1",
        (product_id,)
    )
    if not product:
        return None

    rule = get_active_rule()
    d_weight   = float(rule["demand_weight"])     if rule else 0.50
    s_weight   = float(rule["supply_weight"])     if rule else 0.20
    c_weight   = float(rule["competitor_weight"]) if rule else 0.30
    inv_weight = float(rule["inventory_weight"])  if rule else 0.10
    rule_id    = rule["rule_id"] if rule else None

    base      = float(product["base_price"])
    old_price = float(product["current_price"])
    min_p     = float(product["min_price"])
    max_p     = float(product["max_price"])
    inventory = int(product["inventory"])

    d_score  = get_demand_score(product_id)
    s_score  = get_supply_score(product_id)
    comp_avg = get_competitor_avg(product_id)

    # ── Demand factor ────────────────────────────────────────────────────────
    # Normalised: demand_score=100 → +d_weight, demand_score=0 → -d_weight
    d_factor = ((d_score - 50) / 50) * d_weight

    # ── Supply factor ────────────────────────────────────────────────────────
    # High supply (score=100) → price down, low supply (score=0) → price up
    s_factor = ((50 - s_score) / 50) * s_weight

    # ── Competitor factor ────────────────────────────────────────────────────
    c_factor = 0.0
    if comp_avg > 0:
        diff_pct = (comp_avg - old_price) / old_price  # positive = competitor is higher
        c_factor = diff_pct * c_weight                  # nudge toward competitor price

    # ── Inventory urgency factor ─────────────────────────────────────────────
    inv_factor = 0.0
    if inventory <= 5:
        inv_factor = 0.08 * inv_weight   # critical stock → price up
    elif inventory <= 15:
        inv_factor = 0.04 * inv_weight   # low stock → slight bump
    elif inventory >= 100:
        inv_factor = -0.03 * inv_weight  # overstock → slight discount

    # ── Final price ──────────────────────────────────────────────────────────
    total_adj = d_factor + s_factor + c_factor + inv_factor
    new_price = round(base * (1 + total_adj), 2)
    new_price = max(min_p, min(max_p, new_price))

    # ── Persist ─────────────────────────────────────────────────────────────
    execute_write(
        "UPDATE products SET current_price = %s, updated_at = NOW() WHERE product_id = %s",
        (new_price, product_id)
    )

    execute_write("""
        INSERT INTO dynamic_price_logs
            (product_id, rule_id, old_price, new_price,
             demand_factor, supply_factor, competitor_factor, inventory_factor,
             demand_score, supply_score, competitor_avg)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
    """, (
        product_id, rule_id, old_price, new_price,
        round(d_factor, 4), round(s_factor, 4),
        round(c_factor, 4), round(inv_factor, 4),
        d_score, s_score, comp_avg if comp_avg > 0 else None
    ))

    logger.info(
        "Repriced [%d] %s: %.2f → %.2f (Δ%.1f%%) | d=%.3f s=%.3f c=%.3f inv=%.3f",
        product_id, product["name"], old_price, new_price,
        (new_price - old_price) / old_price * 100 if old_price else 0,
        d_factor, s_factor, c_factor, inv_factor
    )

    return {
        "product_id":   product_id,
        "product_name": product["name"],
        "old_price":    old_price,
        "new_price":    new_price,
        "change_pct":   round((new_price - old_price) / old_price * 100, 2) if old_price else 0,
        "demand_score": d_score,
        "supply_score": s_score,
        "competitor_avg": comp_avg,
        "factors": {
            "demand":     round(d_factor, 4),
            "supply":     round(s_factor, 4),
            "competitor": round(c_factor, 4),
            "inventory":  round(inv_factor, 4),
        }
    }


def price_all_products() -> list[dict]:
    products = fetch_all("SELECT product_id FROM products WHERE is_active = 1")
    results = []
    for p in products:
        r = price_product(p["product_id"])
        if r:
            results.append(r)
    logger.info("Repriced %d products.", len(results))
    return results
