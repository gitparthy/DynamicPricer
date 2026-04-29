"""
DynamicPricer — Database Configuration & Connectivity
"""

import os
import logging
from contextlib import contextmanager

import mysql.connector
from mysql.connector import pooling, Error as MySQLError

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("db_config")

# ─── Connection Parameters ───────────────────────────────────────────────────
DB_CONFIG = {
    "host":       os.getenv("DB_HOST",     "localhost"),
    "port":       int(os.getenv("DB_PORT", 3306)),
    "database":   os.getenv("DB_NAME",     "dynamic_pricing_db"),
    "user":       os.getenv("DB_USER",     "root"),
    "password":   os.getenv("DB_PASSWORD", "Parth@123"),
    "charset":    "utf8mb4",
    "collation":  "utf8mb4_unicode_ci",
    "autocommit": False,
    "connection_timeout": 10,
}

_pool: pooling.MySQLConnectionPool | None = None


def get_pool() -> pooling.MySQLConnectionPool:
    global _pool
    if _pool is None:
        _pool = pooling.MySQLConnectionPool(
            pool_name="pricer_pool",
            pool_size=10,
            pool_reset_session=True,
            **DB_CONFIG,
        )
        logger.info("MySQL connection pool created (size=10).")
    return _pool


@contextmanager
def get_connection():
    conn = get_pool().get_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        yield conn, cursor
        conn.commit()
    except MySQLError as exc:
        conn.rollback()
        logger.error("MySQL error — rolled back: %s", exc)
        raise
    except Exception as exc:
        conn.rollback()
        logger.error("Unexpected error — rolled back: %s", exc)
        raise
    finally:
        cursor.close()
        conn.close()


def check_connection() -> bool:
    try:
        with get_connection() as (_, cursor):
            cursor.execute("SELECT 1")
        return True
    except Exception as exc:
        logger.error("Database health check failed: %s", exc)
        return False


def fetch_all(query: str, params: tuple = ()) -> list[dict]:
    with get_connection() as (_, cursor):
        cursor.execute(query, params)
        return cursor.fetchall()


def fetch_one(query: str, params: tuple = ()) -> dict | None:
    with get_connection() as (_, cursor):
        cursor.execute(query, params)
        return cursor.fetchone()


def execute_write(query: str, params: tuple = ()) -> int:
    with get_connection() as (conn, cursor):
        cursor.execute(query, params)
        return cursor.lastrowid or cursor.rowcount


def execute_many(query: str, param_list: list[tuple]) -> int:
    with get_connection() as (conn, cursor):
        cursor.executemany(query, param_list)
        return cursor.rowcount


if __name__ == "__main__":
    if check_connection():
        print("✔  Database connected.")
    else:
        print("✘  Cannot connect. Check DB_CONFIG / env vars.")
