"""
Endeks, döviz ve emtia fiyatları — TradingView
Altın ve Gümüş TL cinsinden gösterilir
"""
from fastapi import APIRouter
import aiohttp
import logging
from datetime import datetime

router = APIRouter()
logger = logging.getLogger(__name__)

TV_HEADERS = {
    "User-Agent":   "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Accept":       "application/json",
    "Content-Type": "application/json",
    "Origin":       "https://tr.tradingview.com",
    "Referer":      "https://tr.tradingview.com/",
}

_cache = {}
_cache_time = None
CACHE_TTL = 60

def _cache_valid():
    if not _cache_time:
        return False
    return (datetime.now() - _cache_time).seconds < CACHE_TTL


@router.get("/")
async def get_indices():
    global _cache, _cache_time

    if _cache_valid() and _cache:
        return {"data": list(_cache.values())}

    # Önce dolar/TL kurunu çekelim (altın/gümüşü TL'ye çevirmek için)
    usd_try = await _fetch_usdtry()

    results = {}

    # 1. BIST endeksleri
    bist_data = await _fetch_bist_indices()
    results.update(bist_data)

    # 2. Döviz kurları
    fx_data = await _fetch_fx()
    results.update(fx_data)

    # 3. Altın & Gümüş — TL cinsinden
    commodity_data = await _fetch_commodities_tl(usd_try)
    results.update(commodity_data)

    if results:
        _cache = results
        _cache_time = datetime.now()
        return {"data": list(results.values())}

    return {"data": _get_mock_indices()}


async def _fetch_usdtry() -> float:
    """Dolar/TL kurunu çek"""
    body = {
        "symbols": {"tickers": ["FX:USDTRY"]},
        "columns": ["close"],
    }
    try:
        async with aiohttp.ClientSession() as session:
            async with session.post(
                "https://scanner.tradingview.com/global/scan",
                headers=TV_HEADERS, json=body,
                timeout=aiohttp.ClientTimeout(total=8)
            ) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    items = data.get("data", [])
                    if items:
                        return float(items[0]["d"][0] or 38.5)
    except Exception:
        pass
    return 38.5  # fallback


async def _fetch_bist_indices() -> dict:
    """BIST30 ve BIST100"""
    body = {
        "filter": [
            {"left": "exchange", "operation": "equal", "right": "BIST"},
            {"left": "type", "operation": "equal", "right": "index"},
        ],
        "columns": ["name", "description", "close", "change", "change_abs", "open", "high", "low", "volume"],
        "range": [0, 20],
    }
    results = {}
    try:
        async with aiohttp.ClientSession() as session:
            async with session.post(
                "https://scanner.tradingview.com/turkey/scan",
                headers=TV_HEADERS, json=body,
                timeout=aiohttp.ClientTimeout(total=8)
            ) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    for item in data.get("data", []):
                        d   = item.get("d", [])
                        sym = (d[0] or "").replace("BIST:", "")
                        if not sym or not d[2]: continue
                        label_map = {
                            "XU030": "BIST 30", "XU100": "BIST 100",
                            "XU050": "BIST 50", "XBANK": "BIST Banka",
                            "XHOLD": "BIST Holding", "XUSIN": "BIST Sanayi",
                        }
                        results[sym] = {
                            "symbol":     sym,
                            "label":      label_map.get(sym, sym),
                            "type":       "index",
                            "price":      round(float(d[2] or 0), 2),
                            "change_pct": round(float(d[3] or 0), 2),
                            "change":     round(float(d[4] or 0), 2),
                            "open":       round(float(d[5] or d[2] or 0), 2),
                            "high":       round(float(d[6] or d[2] or 0), 2),
                            "low":        round(float(d[7] or d[2] or 0), 2),
                            "source":     "tradingview",
                        }
    except Exception as e:
        logger.error(f"BIST indices error: {e}")
    return results


async def _fetch_fx() -> dict:
    """Döviz kurları"""
    tickers = ["FX:USDTRY", "FX:EURTRY", "FX:GBPTRY", "FX:JPYTRY"]
    body = {
        "symbols": {"tickers": tickers},
        "columns": ["name", "close", "change", "change_abs", "open", "high", "low"],
    }
    labels = {
        "USDTRY": "Dolar/TL", "EURTRY": "Euro/TL",
        "GBPTRY": "Sterlin/TL", "JPYTRY": "Yen/TL",
    }
    results = {}
    try:
        async with aiohttp.ClientSession() as session:
            async with session.post(
                "https://scanner.tradingview.com/global/scan",
                headers=TV_HEADERS, json=body,
                timeout=aiohttp.ClientTimeout(total=8)
            ) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    for item in data.get("data", []):
                        d   = item.get("d", [])
                        sym_full = d[0] or ""
                        sym = sym_full.split(":")[-1]
                        if not d[1]: continue
                        results[sym] = {
                            "symbol":     sym,
                            "label":      labels.get(sym, sym),
                            "type":       "currency",
                            "price":      round(float(d[1] or 0), 4),
                            "change_pct": round(float(d[2] or 0), 2),
                            "change":     round(float(d[3] or 0), 4),
                            "open":       round(float(d[4] or d[1] or 0), 4),
                            "high":       round(float(d[5] or d[1] or 0), 4),
                            "low":        round(float(d[6] or d[1] or 0), 4),
                            "source":     "tradingview",
                            "currency":   "TRY",
                        }
    except Exception as e:
        logger.error(f"FX error: {e}")
    return results


async def _fetch_commodities_tl(usd_try: float) -> dict:
    """
    Altın ve Gümüş — TL cinsinden
    TradingView'dan USD fiyatı çek, USD/TL ile çarp
    """
    tickers = [
        "TVC:GOLD",   # Altın (troy ons, USD)
        "TVC:SILVER", # Gümüş (troy ons, USD)
        "NYMEX:CL1!", # Ham petrol (USD/varil)
    ]
    body = {
        "symbols": {"tickers": tickers},
        "columns": ["name", "close", "change", "open", "high", "low"],
    }
    labels = {
        "GOLD":  {"label": "Altın (TL/gr)",  "type": "commodity", "usd_to_tl": True,  "oz_to_gram": True},
        "SILVER":{"label": "Gümüş (TL/gr)",  "type": "commodity", "usd_to_tl": True,  "oz_to_gram": True},
        "CL1!":  {"label": "Ham Petrol (USD)","type": "commodity", "usd_to_tl": False, "oz_to_gram": False},
    }
    results = {}
    TROY_OZ_TO_GRAM = 31.1035

    try:
        async with aiohttp.ClientSession() as session:
            async with session.post(
                "https://scanner.tradingview.com/global/scan",
                headers=TV_HEADERS, json=body,
                timeout=aiohttp.ClientTimeout(total=8)
            ) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    for item in data.get("data", []):
                        d = item.get("d", [])
                        sym_full = d[0] or ""
                        sym = sym_full.split(":")[-1]
                        if not d[1]: continue

                        cfg = labels.get(sym)
                        if not cfg: continue

                        price_usd   = float(d[1] or 0)
                        change_usd  = float(d[2] or 0)
                        open_usd    = float(d[3] or price_usd)

                        if cfg["usd_to_tl"] and cfg["oz_to_gram"]:
                            # USD/oz → TL/gram
                            price   = round(price_usd  * usd_try / TROY_OZ_TO_GRAM, 2)
                            open_p  = round(open_usd   * usd_try / TROY_OZ_TO_GRAM, 2)
                            chg_pct = round(change_usd, 2)  # % değişim aynı kalır
                            currency = "TRY"
                        else:
                            price   = round(price_usd, 2)
                            open_p  = round(open_usd,  2)
                            chg_pct = round(change_usd, 2)
                            currency = "USD"

                        results[sym] = {
                            "symbol":     sym,
                            "label":      cfg["label"],
                            "type":       cfg["type"],
                            "price":      price,
                            "change_pct": chg_pct,
                            "change":     round(price - open_p, 2),
                            "open":       open_p,
                            "high":       round(float(d[4] or d[1] or 0) * (usd_try / TROY_OZ_TO_GRAM if cfg["oz_to_gram"] else 1), 2),
                            "low":        round(float(d[5] or d[1] or 0) * (usd_try / TROY_OZ_TO_GRAM if cfg["oz_to_gram"] else 1), 2),
                            "source":     "tradingview",
                            "currency":   currency,
                            "usd_price":  round(price_usd, 2) if cfg["usd_to_tl"] else None,
                        }
    except Exception as e:
        logger.error(f"Commodity error: {e}")

    return results


def _get_mock_indices():
    import random
    rng = random.Random(datetime.now().strftime("%Y%m%d"))
    usd = rng.uniform(38, 40)
    return [
        {"symbol":"XU030",  "label":"BIST 30",     "type":"index",    "price":round(rng.uniform(9800,10200),0), "change_pct":round(rng.uniform(-2,2),2), "change":0, "open":0, "high":0, "low":0, "source":"mock"},
        {"symbol":"XU100",  "label":"BIST 100",    "type":"index",    "price":round(rng.uniform(9500,9900),0),  "change_pct":round(rng.uniform(-2,2),2), "change":0, "open":0, "high":0, "low":0, "source":"mock"},
        {"symbol":"USDTRY", "label":"Dolar/TL",    "type":"currency", "price":round(usd,4), "change_pct":round(rng.uniform(-0.5,0.5),2), "change":0, "open":0, "high":0, "low":0, "source":"mock"},
        {"symbol":"EURTRY", "label":"Euro/TL",     "type":"currency", "price":round(usd*1.08,4), "change_pct":round(rng.uniform(-0.5,0.5),2), "change":0, "open":0, "high":0, "low":0, "source":"mock"},
        {"symbol":"GOLD",   "label":"Altın (TL/gr)","type":"commodity","price":round(3000*usd/31.1,2), "change_pct":round(rng.uniform(-1,1),2), "change":0, "open":0, "high":0, "low":0, "source":"mock", "currency":"TRY"},
        {"symbol":"SILVER", "label":"Gümüş (TL/gr)","type":"commodity","price":round(33*usd/31.1,2),  "change_pct":round(rng.uniform(-1,1),2), "change":0, "open":0, "high":0, "low":0, "source":"mock", "currency":"TRY"},
    ]