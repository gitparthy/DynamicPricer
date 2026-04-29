-- =====================================================================
--  DynamicPricer — Core Schema v1.0
-- =====================================================================

DROP DATABASE IF EXISTS dynamic_pricing_db;
CREATE DATABASE dynamic_pricing_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE dynamic_pricing_db;

-- ─── 1. ROLES & USERS ────────────────────────────────────────────────────────

CREATE TABLE roles (
    role_id    INT AUTO_INCREMENT PRIMARY KEY,
    role_name  VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

INSERT INTO roles (role_name) VALUES ('admin'), ('analyst'), ('viewer');

CREATE TABLE users (
    user_id       INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(255) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL DEFAULT 'hash',
    role_id       INT NOT NULL DEFAULT 3,
    location      VARCHAR(100) DEFAULT 'Unknown',
    user_type     ENUM('premium', 'returning', 'new') DEFAULT 'new',
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(role_id)
) ENGINE=InnoDB;

-- ─── 2. PRODUCTS & CATEGORIES ────────────────────────────────────────────────

CREATE TABLE categories (
    category_id   INT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE products (
    product_id    INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(255) NOT NULL,
    category_id   INT NOT NULL,
    base_price    DECIMAL(12,2) NOT NULL,
    current_price DECIMAL(12,2) NOT NULL,
    min_price     DECIMAL(12,2) NOT NULL,
    max_price     DECIMAL(12,2) NOT NULL,
    inventory     INT NOT NULL DEFAULT 0,
    is_active     TINYINT(1) DEFAULT 1,
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(category_id)
) ENGINE=InnoDB;

CREATE TABLE inventory_logs (
    log_id        INT AUTO_INCREMENT PRIMARY KEY,
    product_id    INT NOT NULL,
    prev_stock    INT,
    updated_stock INT,
    reason        VARCHAR(255),
    changed_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id)
) ENGINE=InnoDB;

-- ─── 3. METRICS ──────────────────────────────────────────────────────────────

CREATE TABLE demand_metrics (
    demand_id    INT AUTO_INCREMENT PRIMARY KEY,
    product_id   INT NOT NULL,
    demand_score DECIMAL(5,2) NOT NULL DEFAULT 50.00,
    views        INT DEFAULT 0,
    clicks       INT DEFAULT 0,
    purchases    INT DEFAULT 0,
    recorded_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE supply_metrics (
    supply_id     INT AUTO_INCREMENT PRIMARY KEY,
    product_id    INT NOT NULL,
    supply_score  DECIMAL(5,2) NOT NULL DEFAULT 50.00,
    available_qty INT DEFAULT 0,
    recorded_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE competitor_prices (
    comp_id          INT AUTO_INCREMENT PRIMARY KEY,
    product_id       INT NOT NULL,
    competitor_name  VARCHAR(100) NOT NULL,
    competitor_price DECIMAL(12,2) NOT NULL,
    recorded_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ─── 4. PRICING ENGINE ───────────────────────────────────────────────────────

CREATE TABLE pricing_rules (
    rule_id            INT AUTO_INCREMENT PRIMARY KEY,
    rule_name          VARCHAR(255) NOT NULL,
    demand_weight      DECIMAL(4,2) DEFAULT 0.50,
    supply_weight      DECIMAL(4,2) DEFAULT 0.20,
    competitor_weight  DECIMAL(4,2) DEFAULT 0.30,
    inventory_weight   DECIMAL(4,2) DEFAULT 0.10,
    is_active          TINYINT(1) DEFAULT 1,
    created_at         DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE dynamic_price_logs (
    log_id             INT AUTO_INCREMENT PRIMARY KEY,
    product_id         INT NOT NULL,
    rule_id            INT,
    old_price          DECIMAL(12,2) NOT NULL,
    new_price          DECIMAL(12,2) NOT NULL,
    demand_factor      DECIMAL(6,4) DEFAULT 0.0000,
    supply_factor      DECIMAL(6,4) DEFAULT 0.0000,
    competitor_factor  DECIMAL(6,4) DEFAULT 0.0000,
    inventory_factor   DECIMAL(6,4) DEFAULT 0.0000,
    demand_score       DECIMAL(5,2),
    supply_score       DECIMAL(5,2),
    competitor_avg     DECIMAL(12,2),
    created_at         DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE,
    FOREIGN KEY (rule_id)    REFERENCES pricing_rules(rule_id)
) ENGINE=InnoDB;

-- ─── 5. TRANSACTIONS ─────────────────────────────────────────────────────────

CREATE TABLE transactions (
    txn_id        INT AUTO_INCREMENT PRIMARY KEY,
    user_id       INT NOT NULL,
    product_id    INT NOT NULL,
    price_charged DECIMAL(12,2) NOT NULL,
    quantity      INT NOT NULL DEFAULT 1,
    txn_time      DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id)    REFERENCES users(user_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id)
) ENGINE=InnoDB;

-- ─── SEED DATA ────────────────────────────────────────────────────────────────

INSERT INTO categories (category_name) VALUES
    ('Electronics'), ('Furniture'), ('Books'), ('Clothing'), ('Sports');

INSERT INTO users (name, email, password_hash, role_id, location, user_type) VALUES
    ('Admin User',   'admin@example.com',   'hash', 1, 'Mumbai',      'premium'),
    ('Analyst Priya','priya@example.com',   'hash', 2, 'Bangalore',   'returning'),
    ('Raj Kumar',    'raj@example.com',     'hash', 3, 'Delhi',       'new'),
    ('Sara Shah',    'sara@example.com',    'hash', 3, 'Pune',        'premium'),
    ('Dev Mehta',    'dev@example.com',     'hash', 3, 'Chennai',     'returning');

INSERT INTO products (name, category_id, base_price, current_price, min_price, max_price, inventory) VALUES
    ('iPhone 15 Pro',      1, 999.00,  999.00,  899.00,  1299.00, 45),
    ('Samsung 4K TV',      1, 799.00,  799.00,  699.00,  1099.00, 22),
    ('MacBook Air M2',     1, 1299.00, 1299.00, 1099.00, 1699.00, 15),
    ('Ergonomic Chair',    2, 299.00,  299.00,  249.00,  449.00,  18),
    ('Standing Desk',      2, 499.00,  499.00,  399.00,  699.00,  8),
    ('Clean Code Book',    3, 45.00,   45.00,   35.00,   65.00,   120),
    ('Design Patterns',    3, 55.00,   55.00,   40.00,   80.00,   80),
    ('Nike Running Shoes', 4, 120.00,  120.00,  90.00,   160.00,  60),
    ('Adidas Tracksuit',   5, 85.00,   85.00,   65.00,   120.00,  35),
    ('Yoga Mat Pro',       5, 40.00,   40.00,   25.00,   65.00,   4);

INSERT INTO pricing_rules (rule_name, demand_weight, supply_weight, competitor_weight, inventory_weight, is_active) VALUES
    ('Standard Dynamic',  0.50, 0.20, 0.30, 0.10, 1),
    ('Aggressive Growth', 0.70, 0.15, 0.15, 0.05, 0),
    ('Conservative',      0.30, 0.30, 0.40, 0.05, 0);

INSERT INTO demand_metrics (product_id, demand_score, views, clicks, purchases) VALUES
    (1, 82.0, 1200, 340, 45),
    (2, 65.0, 800,  200, 22),
    (3, 91.0, 2000, 600, 80),
    (4, 58.0, 400,  110, 18),
    (5, 45.0, 300,  80,  12),
    (6, 72.0, 600,  180, 40),
    (7, 60.0, 450,  120, 30),
    (8, 78.0, 900,  250, 55),
    (9, 50.0, 350,  95,  20),
    (10, 88.0, 700, 220, 35);

INSERT INTO supply_metrics (product_id, supply_score, available_qty) VALUES
    (1, 40.0, 45),
    (2, 60.0, 22),
    (3, 30.0, 15),
    (4, 55.0, 18),
    (5, 25.0, 8),
    (6, 80.0, 120),
    (7, 75.0, 80),
    (8, 65.0, 60),
    (9, 55.0, 35),
    (10, 15.0, 4);

INSERT INTO competitor_prices (product_id, competitor_name, competitor_price) VALUES
    (1, 'Amazon',    1049.00),
    (1, 'Flipkart',  1019.00),
    (2, 'Amazon',    820.00),
    (3, 'BestBuy',   1350.00),
    (4, 'IKEA',      319.00),
    (5, 'Autonomous', 529.00),
    (8, 'Nike Store', 130.00),
    (9, 'Adidas',    90.00);

INSERT INTO transactions (user_id, product_id, price_charged, quantity, txn_time) VALUES
    (1, 1, 999.00, 2, DATE_SUB(NOW(), INTERVAL 1 DAY)),
    (2, 3, 1299.00, 1, DATE_SUB(NOW(), INTERVAL 2 DAY)),
    (3, 6, 45.00,  3, DATE_SUB(NOW(), INTERVAL 2 DAY)),
    (4, 8, 120.00, 1, DATE_SUB(NOW(), INTERVAL 3 DAY)),
    (5, 2, 799.00, 1, DATE_SUB(NOW(), INTERVAL 4 DAY)),
    (1, 4, 299.00, 1, DATE_SUB(NOW(), INTERVAL 5 DAY)),
    (2, 9, 85.00,  2, DATE_SUB(NOW(), INTERVAL 6 DAY)),
    (3, 1, 999.00, 1, DATE_SUB(NOW(), INTERVAL 7 DAY)),
    (4, 7, 55.00,  2, DATE_SUB(NOW(), INTERVAL 8 DAY)),
    (5, 10, 40.00, 3, DATE_SUB(NOW(), INTERVAL 9 DAY));
