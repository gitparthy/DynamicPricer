# DynamicPricer

A rule-based **Dynamic Pricing Engine** built with React + Flask + MySQL.

Automatically adjusts product prices in real-time based on:
- 📈 **Demand score** — high demand pushes price up
- 📦 **Supply score** — low supply pushes price up
- 🏪 **Competitor prices** — nudges price toward market average
- ⚠️ **Inventory levels** — low stock triggers urgency surcharge

## Tech Stack

| Layer    | Technology |
|----------|-----------|
| Frontend | React 19 + Vite + Recharts |
| Backend  | Python Flask + Flask-CORS |
| Database | MySQL 8 |
| Styling  | Vanilla CSS (custom design system) |

## Features

- **Dashboard** — Revenue chart, KPI cards, low-stock alerts, recent price logs
- **Products** — Demand/Supply sliders per product, one-click reprice, sell units
- **Pricing Rules** — Configurable weight system (demand / supply / competitor / inventory)
- **Run Pricing** — Reprice all products or individual ones, results shown inline
- **Transactions** — Record sales, full history table
- **Users** — Manage system users and roles
- **Competitor Prices** — Track competitor data, used in pricing calculations
- **Price History** — Full audit log of every price change with all factors

## Setup

### 1. Database

```sql
mysql -u root -p < schema.sql
```

### 2. Backend

```bash
cd /path/to/project
python -m venv venv
source venv/bin/activate
pip install flask flask-cors mysql-connector-python
python app.py
# Runs on http://localhost:5001
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
# Runs on http://localhost:5173
```

## Database Schema

- `products` — name, base_price, current_price, min/max price, inventory
- `categories` — product categories
- `pricing_rules` — demand/supply/competitor/inventory weights
- `demand_metrics` — demand score history per product
- `supply_metrics` — supply score history per product
- `competitor_prices` — competitor price entries per product
- `dynamic_price_logs` — full audit log of every pricing run
- `transactions` — sales records
- `users` — system users with roles
- `inventory_logs` — stock level change history

## Pricing Algorithm

```
new_price = base_price × (1 + demand_factor + supply_factor + competitor_factor + inventory_factor)
new_price = clamp(new_price, min_price, max_price)
```

Where each factor = `(score_signal) × weight` from the active pricing rule.

## Environment Variables

| Variable      | Default            |
|---------------|--------------------|
| `DB_HOST`     | `localhost`        |
| `DB_PORT`     | `3306`             |
| `DB_NAME`     | `dynamic_pricing_db` |
| `DB_USER`     | `root`             |
| `DB_PASSWORD` | *(set in db_config.py)* |
