"""
Gerçek zamanlı veri çekici
Kaynak önceliği:
1. Borsa İstanbul resmi JSON API (ücretsiz, herkese açık)
2. Bigpara API (ücretsiz)  
3. Investing.com scraping
4. Mock fallback
"""
import aiohttp
import asyncio
import json
import logging
from datetime import datetime, timedelta
from typing import Optional

logger = logging.getLogger(__name__)

# Cache: son çekilen veriler (30 dk geçerliliği)
_price_cache: dict = {}
_cache_time:  dict = {}
CACHE_TTL = 1800  # 30 dakika


def _is_cache_valid(symbol: str) -> bool:
    if symbol not in _cache_time:
        return False
    return (datetime.now() - _cache_time[symbol]).seconds < CACHE_TTL


async def fetch_bist_official(symbol: str) -> Optional[dict]:
    """
    Borsa İstanbul resmi veri servisi
    endpoint: https://api.borsaistanbul.com.tr/
    """
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json",
        "Referer": "https://www.borsaistanbul.com/"
    }
    urls = [
        f"https://api.borsaistanbul.com.tr/api/v2/hisse/{symbol}",
        f"https://api.borsaistanbul.com.tr/api/v1/stock/{symbol}/price",
    ]
    async with aiohttp.ClientSession() as session:
        for url in urls:
            try:
                async with session.get(url, headers=headers, timeout=aiohttp.ClientTimeout(total=5)) as resp:
                    if resp.status == 200:
                        data = await resp.json()
                        return data
            except Exception:
                continue
    return None


async def fetch_bigpara(symbol: str) -> Optional[dict]:
    """
    Bigpara (Hürriyet) - ücretsiz hisse verisi
    """
    url = f"https://bigpara.hurriyet.com.tr/api/v1/hisse/info?code={symbol}"
    headers = {
        "User-Agent": "Mozilla/5.0",
        "Referer": "https://bigpara.hurriyet.com.tr/"
    }
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(url, headers=headers, timeout=aiohttp.ClientTimeout(total=6)) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    if data and "data" in data:
                        d = data["data"]
                        return {
                            "symbol":     symbol,
                            "price":      float(str(d.get("alis") or d.get("satis") or d.get("kapanis") or 0).replace(",",".")),
                            "change_pct": float(str(d.get("yuzdelik") or 0).replace(",",".")),
                            "change":     float(str(d.get("degisim") or 0).replace(",",".")),
                            "open":       float(str(d.get("acilis") or 0).replace(",",".")),
                            "high":       float(str(d.get("yuksek") or 0).replace(",",".")),
                            "low":        float(str(d.get("dusuk") or 0).replace(",",".")),
                            "volume":     int(str(d.get("hacim") or 0).replace(",","").replace(".","")[:15] or 0),
                            "source":     "bigpara",
                        }
    except Exception as e:
        logger.debug(f"Bigpara {symbol}: {e}")
    return None


async def fetch_isyatirim(symbol: str) -> Optional[dict]:
    """
    İş Yatırım - hisse fiyat verisi
    """
    url = f"https://www.isyatirim.com.tr/api/data/equity?symbols={symbol}.E.BIST"
    headers = {
        "User-Agent": "Mozilla/5.0",
        "Referer": "https://www.isyatirim.com.tr/",
        "Accept": "application/json",
    }
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(url, headers=headers, timeout=aiohttp.ClientTimeout(total=6)) as resp:
                if resp.status == 200:
                    text = await resp.text()
                    data = json.loads(text)
                    if data and len(data) > 0:
                        d = data[0]
                        price = float(d.get("CLOSING_PRICE") or d.get("LAST") or 0)
                        prev  = float(d.get("PREV_CLOSING_PRICE") or price)
                        chg   = price - prev
                        return {
                            "symbol":     symbol,
                            "price":      round(price, 2),
                            "change":     round(chg, 2),
                            "change_pct": round(chg / prev * 100 if prev else 0, 2),
                            "open":       float(d.get("OPEN") or price),
                            "high":       float(d.get("HIGH") or price),
                            "low":        float(d.get("LOW") or price),
                            "volume":     int(d.get("VOLUME") or 0),
                            "source":     "isyatirim",
                        }
    except Exception as e:
        logger.debug(f"IsYatirim {symbol}: {e}")
    return None


async def fetch_finans_gundem(symbol: str) -> Optional[dict]:
    """
    Finans Gündem / Mynet Finans scraping
    """
    url = f"https://finans.mynet.com/borsa/hisseler/{symbol.lower()}-hisse-senedi/"
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(url, headers=headers, timeout=aiohttp.ClientTimeout(total=6)) as resp:
                if resp.status == 200:
                    from bs4 import BeautifulSoup
                    html = await resp.text()
                    soup = BeautifulSoup(html, "html.parser")
                    # Fiyat elementini bul
                    price_el = soup.select_one(".stock-price, .price-value, [class*='price']")
                    if price_el:
                        price_text = price_el.text.strip().replace(",",".").replace("₺","").strip()
                        try:
                            price = float(price_text)
                            return {"symbol": symbol, "price": price, "source": "mynet"}
                        except ValueError:
                            pass
    except Exception as e:
        logger.debug(f"Mynet {symbol}: {e}")
    return None


async def get_real_price(symbol: str, base_price: float) -> dict:
    """
    Gerçek fiyat çek — birden fazla kaynağı dene
    """
    # Cache kontrolü
    if _is_cache_valid(symbol) and symbol in _price_cache:
        return _price_cache[symbol]

    # Paralel olarak tüm kaynakları dene
    results = await asyncio.gather(
        fetch_bigpara(symbol),
        fetch_isyatirim(symbol),
        return_exceptions=True
    )

    for r in results:
        if isinstance(r, dict) and r.get("price") and r["price"] > 0:
            data = {
                "symbol":     symbol,
                "price":      r["price"],
                "change":     r.get("change", 0),
                "change_pct": r.get("change_pct", 0),
                "open":       r.get("open", r["price"]),
                "high":       r.get("high", r["price"]),
                "low":        r.get("low", r["price"]),
                "volume":     r.get("volume", 0),
                "source":     r.get("source", "live"),
                "mock":       False,
            }
            _price_cache[symbol] = data
            _cache_time[symbol]  = datetime.now()
            return data

    # Tüm kaynaklar başarısız → mock döndür ama logla
    logger.warning(f"Tüm kaynaklar başarısız: {symbol}, mock kullanılıyor")
    return None


async def fetch_history_isyatirim(symbol: str, period: str = "1y") -> Optional[list]:
    """
    İş Yatırım'dan tarihsel veri
    """
    period_days = {"1g":1,"1h":7,"1a":30,"6a":180,"1y":365,"5y":1825}
    days = period_days.get(period, 365)
    end   = datetime.now()
    start = end - timedelta(days=days)

    url = (
        f"https://www.isyatirim.com.tr/api/data/financial/hisse/getHistoricalPrice"
        f"?period=1d"
        f"&from={start.strftime('%Y-%m-%d')}"
        f"&to={end.strftime('%Y-%m-%d')}"
        f"&hissekodu={symbol}"
    )
    headers = {
        "User-Agent": "Mozilla/5.0",
        "Referer": "https://www.isyatirim.com.tr/",
    }
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(url, headers=headers, timeout=aiohttp.ClientTimeout(total=10)) as resp:
                if resp.status == 200:
                    data = await resp.json()
                    if data and isinstance(data, list) and len(data) > 5:
                        result = []
                        for item in data:
                            try:
                                result.append({
                                    "date":   item.get("date") or item.get("Date",""),
                                    "open":   float(item.get("open") or item.get("Open") or 0),
                                    "high":   float(item.get("high") or item.get("High") or 0),
                                    "low":    float(item.get("low")  or item.get("Low")  or 0),
                                    "close":  float(item.get("close")or item.get("Close")or 0),
                                    "volume": int(item.get("volume") or item.get("Volume") or 0),
                                })
                            except Exception:
                                continue
                        if result:
                            return result
    except Exception as e:
        logger.debug(f"IsYatirim history {symbol}: {e}")
    return None
