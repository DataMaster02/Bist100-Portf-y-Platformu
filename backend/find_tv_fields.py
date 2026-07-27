"""
TradingView alan adlarını test et - bunu backend klasöründe çalıştır:
python find_tv_fields.py
"""
import asyncio
import aiohttp

TV_URL = "https://scanner.tradingview.com/turkey/scan"
TV_HEADERS = {
    "User-Agent":   "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Accept":       "application/json",
    "Content-Type": "application/json",
    "Origin":       "https://tr.tradingview.com",
    "Referer":      "https://tr.tradingview.com/",
}

# Test edilecek alanlar
TEST_FIELDS = [
    "price_to_book_ratio",
    "price_book_ratio", 
    "pb_ratio",
    "P/B",
    "dividends_yield",
    "dividend_yield",
    "dividend_yield_recent",
    "High.6M",
    "Low.6M",
    "high_52_week",
    "low_52_week",
    "return_on_equity",
    "roe",
]

async def test_field(field: str) -> bool:
    body = {
        "filter": [{"left": "exchange", "operation": "equal", "right": "BIST"}],
        "columns": ["name", "close", field],
        "range": [0, 3],
    }
    async with aiohttp.ClientSession() as session:
        async with session.post(TV_URL, headers=TV_HEADERS, json=body,
                                timeout=aiohttp.ClientTimeout(total=8)) as resp:
            if resp.status == 200:
                return True
            else:
                text = await resp.text()
                return False

async def main():
    print("TradingView alan adı testi başlıyor...\n")
    # Önce minimal çalışan test
    body = {
        "filter": [{"left": "exchange", "operation": "equal", "right": "BIST"}],
        "columns": ["name", "close", "change", "open", "high", "low", "volume",
                    "market_cap_basic", "price_earnings_ttm",
                    "earnings_per_share_basic_ttm", "sector",
                    "Recommend.All", "RSI", "beta_1_year",
                    "return_on_equity"],
        "sort": {"sortBy": "market_cap_basic", "sortOrder": "desc"},
        "range": [0, 5],
    }
    async with aiohttp.ClientSession() as session:
        async with session.post(TV_URL, headers=TV_HEADERS, json=body,
                                timeout=aiohttp.ClientTimeout(total=10)) as resp:
            if resp.status == 200:
                data = await resp.json()
                items = data.get("data", [])
                print(f"✅ Temel alanlar çalışıyor! {len(items)} hisse geldi")
                if items:
                    d = items[0]["d"]
                    print(f"  Örnek: {d[0]} fiyat={d[1]}")
            else:
                text = await resp.text()
                print(f"❌ Temel alanlar başarısız: {text}")
                return

    print("\nEk alanları test ediliyor...")
    for field in TEST_FIELDS:
        ok = await test_field(field)
        print(f"  {'✅' if ok else '❌'} {field}")
        await asyncio.sleep(0.3)

asyncio.run(main())
