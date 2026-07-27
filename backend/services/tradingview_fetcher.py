"""
TradingView Scanner API — Alan adları test edildi ✅
"""
import aiohttp
import asyncio
import logging
import time
from datetime import datetime

logger = logging.getLogger(__name__)

TV_SCAN_URL = "https://scanner.tradingview.com/turkey/scan"
TV_HEADERS = {
    "User-Agent":   "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Accept":       "application/json",
    "Content-Type": "application/json",
    "Origin":       "https://tr.tradingview.com",
    "Referer":      "https://tr.tradingview.com/",
}

# Tüm alan adları test edildi ✅
TV_COLUMNS = [
    "name",                          # 0  sembol
    "description",                   # 1  şirket adı
    "close",                         # 2  son fiyat
    "change",                        # 3  değişim %
    "change_abs",                    # 4  değişim TL
    "open",                          # 5  açılış
    "high",                          # 6  yüksek
    "low",                           # 7  düşük
    "volume",                        # 8  hacim
    "market_cap_basic",              # 9  piyasa değeri
    "price_earnings_ttm",            # 10 F/K
    "earnings_per_share_basic_ttm",  # 11 EPS
    "sector",                        # 12 sektör
    "Recommend.All",                 # 13 teknik öneri
    "RSI",                           # 14 RSI
    "beta_1_year",                   # 15 beta
    "return_on_equity",              # 16 ROE ✅
    "price_book_ratio",              # 17 F/DD ✅
    "dividends_yield",               # 18 temettü ✅
    "dividend_yield_recent",         # 19 son temettü ✅
    "High.6M",                       # 20 6 aylık yüksek ✅
    "Low.6M",                        # 21 6 aylık düşük ✅
]

_tv_cache: list = []
_tv_cache_time: float = 0
_tv_cache_map: dict = {}
CACHE_TTL = 15
_fetch_lock = asyncio.Lock()


def _cache_valid() -> bool:
    if not _tv_cache_time:
        return False
    return time.monotonic() - _tv_cache_time < CACHE_TTL


def _parse(raw_data: list) -> list[dict]:
    results = []
    for item in raw_data:
        try:
            d = item.get("d", [])

            def g(i, default=None):
                try:
                    v = d[i]
                    return v if v is not None else default
                except IndexError:
                    return default

            sym_full = g(0, "")
            symbol   = sym_full.replace("BIST:", "").strip()
            price    = g(2)

            if not symbol or not price or float(price) <= 0:
                continue

            price = round(float(price), 2)

            results.append({
                "symbol":      symbol,
                "name":        g(1, symbol),
                "price":       price,
                "change_pct":  round(float(g(3) or 0), 2),
                "change":      round(float(g(4) or 0), 2),
                "open":        round(float(g(5) or price), 2),
                "high":        round(float(g(6) or price), 2),
                "low":         round(float(g(7) or price), 2),
                "volume":      int(g(8) or 0),
                "market_cap":  g(9),
                "pe_ratio":    round(float(g(10)), 2) if g(10) else None,
                "eps":         round(float(g(11)), 2) if g(11) else None,
                "sector":      g(12, ""),
                "tv_recommend":round(float(g(13)), 3) if g(13) else None,
                "rsi":         round(float(g(14)), 1) if g(14) else None,
                "beta":        round(float(g(15)), 2) if g(15) else None,
                "roe":         round(float(g(16)), 3) if g(16) else None,
                "pb_ratio":    round(float(g(17)), 2) if g(17) else None,
                "dividend":    round(float(g(18)), 3) if g(18) else None,
                "dividend_recent": round(float(g(19)), 3) if g(19) else None,
                "high_6m":     round(float(g(20)), 2) if g(20) else None,
                "low_6m":      round(float(g(21)), 2) if g(21) else None,
                "source":      "tradingview",
                "mock":        False,
                "updated_at":  datetime.now().strftime("%H:%M:%S"),
            })
        except Exception as e:
            logger.debug(f"Parse hatası: {e}")
    return results


async def fetch_all_bist_tv() -> list[dict]:
    global _tv_cache, _tv_cache_time, _tv_cache_map

    if _cache_valid() and _tv_cache:
        return _tv_cache

    async with _fetch_lock:
        if _cache_valid() and _tv_cache:
            return _tv_cache
        return await _fetch_all_bist_tv_uncached()


async def _fetch_all_bist_tv_uncached() -> list[dict]:
    global _tv_cache, _tv_cache_time, _tv_cache_map

    body = {
        "filter": [
            {"left": "exchange", "operation": "equal", "right": "BIST"},
            {"left": "type", "operation": "equal", "right": "stock"}
        ],
        "columns": TV_COLUMNS,
        "sort":    {"sortBy": "market_cap_basic", "sortOrder": "desc"},
        "range":   [0, 2000],
    }

    try:
        async with aiohttp.ClientSession() as session:
            async with session.post(
                TV_SCAN_URL, headers=TV_HEADERS, json=body,
                timeout=aiohttp.ClientTimeout(total=15)
            ) as resp:
                if resp.status != 200:
                    text = await resp.text()
                    logger.error(f"TV HTTP {resp.status}: {text[:200]}")
                    return _tv_cache or []

                data   = await resp.json()
                raw    = data.get("data", [])
                total  = data.get("totalCount", 0)

                parsed = _parse(raw)
                logger.info(f"✅ TradingView: {total} toplam, {len(parsed)} hisse parse edildi")

                _tv_cache      = parsed
                _tv_cache_time = time.monotonic()
                _tv_cache_map  = {p["symbol"]: p for p in parsed}
                return parsed

    except Exception as e:
        logger.error(f"TV fetch hatası: {e}")
        return _tv_cache or []


async def fetch_single_tv(symbol: str) -> dict | None:
    if _cache_valid() and symbol in _tv_cache_map:
        return _tv_cache_map[symbol]
    await fetch_all_bist_tv()
    return _tv_cache_map.get(symbol)


async def fetch_tv_history(symbol: str, period: str = "1y") -> list[dict]:
    period_cfg = {
        "1g": ("5",   78),
        "1h": ("60",  42),
        "1a": ("D",   31),
        "6a": ("D",  182),
        "1y": ("D",  366),
        "5y": ("W",  261),
    }
    resolution, bars = period_cfg.get(period, ("D", 366))

    url = "https://data.tradingview.com/datafeed/history"
    params = {
        "symbol":       f"BIST:{symbol}",
        "resolution":   resolution,
        "countback":    str(bars),
        "currencyCode": "TRY",
    }
    headers = {
        **TV_HEADERS,
        "Referer": f"https://tr.tradingview.com/symbols/BIST-{symbol}/",
    }

    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(
                url, params=params, headers=headers,
                timeout=aiohttp.ClientTimeout(total=12)
            ) as resp:
                if resp.status != 200:
                    return []
                data = await resp.json()
                if data.get("s") != "ok":
                    return []

                times  = data.get("t", [])
                opens  = data.get("o", [])
                highs  = data.get("h", [])
                lows   = data.get("l", [])
                closes = data.get("c", [])
                vols   = data.get("v", [])

                result = []
                for i, ts in enumerate(times):
                    dt = datetime.fromtimestamp(int(ts))
                    result.append({
                        "date":   dt.strftime("%Y-%m-%dT%H:%M:%S"),
                        "open":   round(float(opens[i]),  2),
                        "high":   round(float(highs[i]),  2),
                        "low":    round(float(lows[i]),   2),
                        "close":  round(float(closes[i]), 2),
                        "volume": int(vols[i]) if i < len(vols) else 0,
                    })

                logger.info(f"✅ TV history {symbol}/{period}: {len(result)} bar")
                return result

    except Exception as e:
        logger.warning(f"TV history {symbol}: {e}")
        return []
