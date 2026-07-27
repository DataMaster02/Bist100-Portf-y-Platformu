"""
Arka plan zamanlayıcı — APScheduler
"""
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.cron import CronTrigger
import logging

from services.stock_service import get_all_prices
from services.database import get_db

logger = logging.getLogger(__name__)
scheduler = AsyncIOScheduler(timezone="Europe/Istanbul")


async def update_prices():
    logger.info("⏰ Fiyat güncellemesi başlıyor...")
    try:
        prices = await get_all_prices()
        async with get_db() as db:
            for p in prices:
                await db.execute(
                    "INSERT INTO stock_prices (symbol, price, change_pct, volume) VALUES (?, ?, ?, ?)",
                    (p["symbol"], p["price"], p.get("change_pct", 0), p.get("volume", 0))
                )
            await db.commit()
        logger.info(f"✅ {len(prices)} hisse fiyatı güncellendi")
    except Exception as e:
        logger.error(f"Fiyat güncelleme hatası: {e}")


async def cleanup_old_data():
    async with get_db() as db:
        await db.execute("DELETE FROM stock_prices WHERE timestamp < datetime('now', '-30 days')")
        await db.commit()
    logger.info("🧹 Eski veriler temizlendi")


def start_scheduler():
    scheduler.add_job(update_prices, IntervalTrigger(seconds=30), id="price_update",
                      replace_existing=True, max_instances=1, coalesce=True)
    scheduler.add_job(cleanup_old_data, CronTrigger(hour=2, minute=0), id="cleanup",      replace_existing=True)
    scheduler.start()
    logger.info("🚀 Zamanlayıcı başlatıldı")


def stop_scheduler():
    scheduler.shutdown(wait=False)
    logger.info("⛔ Zamanlayıcı durduruldu")
