"""
Hisse fiyat & bilgi endpoint'leri — TradingView tabanlı
"""
from fastapi import APIRouter, HTTPException, Query
from services.bist_symbols import ALL_BIST_SYMBOLS, COMPANY_INFO
from services.stock_service import (
    get_current_price, get_all_prices, get_history,
    get_stock_info, fetch_price_targets, _mock_price, _mock_history
)
from services.database import get_db

router = APIRouter()


@router.get("/list")
async def list_stocks():
    try:
        live = await get_all_prices()
        live_by_symbol = {item["symbol"]: item for item in live}
        symbols = sorted(live_by_symbol)
    except RuntimeError:
        live_by_symbol = {}
        symbols = ALL_BIST_SYMBOLS
    symbols_with_info = [
        {"symbol": sym,
         "name": live_by_symbol.get(sym, {}).get("name") or COMPANY_INFO.get(sym, {}).get("name", sym),
         "sector": live_by_symbol.get(sym, {}).get("sector") or COMPANY_INFO.get(sym, {}).get("sector", "")}
        for sym in symbols
    ]
    return {"symbols": symbols_with_info, "count": len(symbols_with_info)}


@router.get("/prices")
async def all_prices():
    """TradingView'dan tüm BIST fiyatları — canlı"""
    try:
        prices = await get_all_prices()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"data": prices, "count": len(prices)}


@router.get("/watchlist/all")
async def get_watchlist():
    async with get_db() as db:
        cur  = await db.execute("SELECT symbol, added_at FROM watchlist ORDER BY added_at DESC")
        rows = await cur.fetchall()
    return {"symbols": [{"symbol": r[0], "added_at": r[1]} for r in rows]}


@router.post("/watchlist/{symbol}")
async def add_to_watchlist(symbol: str):
    async with get_db() as db:
        await db.execute("INSERT OR IGNORE INTO watchlist (symbol) VALUES (?)", (symbol.upper(),))
        await db.commit()
    return {"message": f"{symbol.upper()} eklendi"}


@router.delete("/watchlist/{symbol}")
async def remove_from_watchlist(symbol: str):
    async with get_db() as db:
        await db.execute("DELETE FROM watchlist WHERE symbol = ?", (symbol.upper(),))
        await db.commit()
    return {"message": f"{symbol.upper()} çıkarıldı"}


@router.get("/{symbol}/price")
async def stock_price(symbol: str):
    try:
        return await get_current_price(symbol.upper())
    except LookupError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/{symbol}/history")
async def stock_history(symbol: str, period: str = Query("1y")):
    if period not in {"1g", "1h", "1a", "6a", "1y", "5y"}:
        raise HTTPException(status_code=400, detail="Geçersiz dönem")
    try:
        data = await get_history(symbol.upper(), period)
    except LookupError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"symbol": symbol.upper(), "period": period, "data": data}


@router.get("/{symbol}/info")
async def stock_info(symbol: str):
    return await get_stock_info(symbol.upper())


@router.get("/{symbol}/targets")
async def price_targets(symbol: str):
    targets = await fetch_price_targets(symbol.upper())
    return {"symbol": symbol.upper(), "targets": targets}


@router.get("/{symbol}/compare")
async def compare_with_index(
    symbol: str,
    period: str  = Query("1y"),
    indices: str = Query("XU030,XU100"),
):
    sym          = symbol.upper()
    compare_list = [s.strip() for s in indices.split(",") if s.strip()]
    results      = {}

    import asyncio
    all_syms = [sym] + compare_list
    hists    = await asyncio.gather(*[get_history(s, period) for s in all_syms], return_exceptions=True)

    for s, hist in zip(all_syms, hists):
        if isinstance(hist, list) and hist:
            first = hist[0]["close"]
            if first and first > 0:
                results[s] = [
                    {"date": d["date"], "value": round(d["close"] / first * 100, 2)}
                    for d in hist
                ]
    return {"symbol": sym, "period": period, "series": results}


@router.get("/commodity/{symbol}/history")
async def commodity_history(symbol: str, period: str = "1y"):
    """Altın, Gümüş tarihsel veri — TL cinsinden"""
    from services.tradingview_fetcher import fetch_tv_history
    import aiohttp

    # Önce USD/TRY kuru çek
    usd_try = 38.5
    try:
        async with aiohttp.ClientSession() as session:
            body = {"symbols":{"tickers":["FX:USDTRY"]},"columns":["close"]}
            async with session.post("https://scanner.tradingview.com/global/scan",
                headers={"User-Agent":"Mozilla/5.0","Content-Type":"application/json","Origin":"https://tr.tradingview.com","Referer":"https://tr.tradingview.com/"},
                json=body, timeout=aiohttp.ClientTimeout(total=5)) as r:
                if r.status == 200:
                    d = await r.json()
                    if d.get("data"):
                        usd_try = float(d["data"][0]["d"][0] or 38.5)
    except Exception:
        pass

    sym_map = {"GOLD": "TVC:GOLD", "SILVER": "TVC:SILVER", "USDTRY": "FX:USDTRY"}
    tv_sym = sym_map.get(symbol.upper(), f"TVC:{symbol}")

    # TV history endpoint doğrudan
    TROY_OZ_TO_GRAM = 31.1035
    hist = await fetch_tv_history(symbol.upper(), period)

    if hist and symbol.upper() in ["GOLD", "SILVER"]:
        # USD → TL/gram çevir
        hist = [{**h, "close": round(h["close"] * usd_try / TROY_OZ_TO_GRAM, 2),
                      "open":  round(h["open"]  * usd_try / TROY_OZ_TO_GRAM, 2),
                      "high":  round(h["high"]  * usd_try / TROY_OZ_TO_GRAM, 2),
                      "low":   round(h["low"]   * usd_try / TROY_OZ_TO_GRAM, 2)} for h in hist]

    if not hist:
        from services.stock_service import _mock_history
        hist = _mock_history(symbol, period)

    return {"symbol": symbol.upper(), "period": period, "data": hist}
