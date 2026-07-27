"""
Veritabanı servisi — SQLite (aiosqlite)
"""
import aiosqlite
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "bist.db")


def get_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    return aiosqlite.connect(DB_PATH)


async def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.executescript("""
        CREATE TABLE IF NOT EXISTS stock_prices (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol      TEXT NOT NULL,
            price       REAL NOT NULL,
            open        REAL,
            high        REAL,
            low         REAL,
            volume      INTEGER,
            change_pct  REAL,
            timestamp   DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS portfolio (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol      TEXT NOT NULL,
            shares      REAL NOT NULL,
            avg_cost    REAL NOT NULL,
            buy_date    DATE NOT NULL,
            notes       TEXT,
            created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS watchlist (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol      TEXT NOT NULL UNIQUE,
            added_at    DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS price_targets (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol      TEXT NOT NULL,
            institution TEXT NOT NULL,
            target      REAL NOT NULL,
            action      TEXT,
            date        DATE,
            updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS news_sentiment (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol      TEXT NOT NULL,
            headline    TEXT NOT NULL,
            source      TEXT,
            sentiment   REAL,
            label       TEXT,
            url         TEXT,
            published   DATETIME,
            fetched_at  DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS financials (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            symbol      TEXT NOT NULL,
            period      TEXT NOT NULL,
            revenue     REAL,
            net_income  REAL,
            ebitda      REAL,
            eps         REAL,
            roe         REAL,
            debt_equity REAL,
            updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_stock_prices_symbol ON stock_prices(symbol);
        CREATE INDEX IF NOT EXISTS idx_portfolio_symbol   ON portfolio(symbol);
        CREATE INDEX IF NOT EXISTS idx_news_symbol        ON news_sentiment(symbol);
        """)
        await db.commit()
    print("✅ Veritabanı hazır:", DB_PATH)
