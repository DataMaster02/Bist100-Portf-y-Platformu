"""TradingView websocket üzerinden gerçek OHLCV geçmiş verisi."""
import asyncio
import json
import logging
import random
import re
import string
import time
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

PERIODS = {
    "1g": ("5", 120),
    "1h": ("60", 180),
    "1a": ("1D", 31),
    "6a": ("1D", 190),
    "1y": ("1D", 370),
    "5y": ("1W", 270),
}


def _frame(method: str, params: list) -> str:
    payload = json.dumps({"m": method, "p": params}, separators=(",", ":"))
    return f"~m~{len(payload)}~m~{payload}"


def _session(prefix: str) -> str:
    return prefix + "_" + "".join(random.choices(string.ascii_lowercase, k=12))


async def fetch_history(symbol: str, period: str = "1y") -> list[dict]:
    """BIST sembolünün gerçek, bölünmeye göre düzeltilmiş OHLCV serisini getirir."""
    import websockets

    resolution, bars = PERIODS.get(period, PERIODS["1y"])
    tv_symbol = f"BIST:{symbol.upper()}"
    chart_session, quote_session = _session("cs"), _session("qs")
    url = "wss://data.tradingview.com/socket.io/websocket?from=tradingview-widget"

    try:
        async with websockets.connect(
            url,
            additional_headers={
                "Origin": "https://www.tradingview.com",
                "User-Agent": "Mozilla/5.0",
            },
            open_timeout=10,
            close_timeout=3,
            ping_interval=20,
            max_size=8_000_000,
        ) as ws:
            symbol_spec = "=" + json.dumps({
                "symbol": tv_symbol,
                "adjustment": "splits",
                "session": "regular",
            }, separators=(",", ":"))
            commands = [
                ("set_auth_token", ["unauthorized_user_token"]),
                ("chart_create_session", [chart_session, ""]),
                ("quote_create_session", [quote_session]),
                ("quote_add_symbols", [quote_session, tv_symbol, {"flags": ["force_permission"]}]),
                ("resolve_symbol", [chart_session, "symbol_1", symbol_spec]),
                ("create_series", [chart_session, "s1", "s1", "symbol_1", resolution, bars, ""]),
                ("switch_timezone", [chart_session, "Europe/Istanbul"]),
            ]
            for method, params in commands:
                await ws.send(_frame(method, params))

            chunks = []
            deadline = time.monotonic() + 15
            while time.monotonic() < deadline:
                message = await asyncio.wait_for(
                    ws.recv(), timeout=max(1, deadline - time.monotonic())
                )
                chunks.append(message)
                if '"series_completed"' in message:
                    break

        buffer = "".join(chunks)
        result_by_timestamp = {}
        pattern = r"~m~\d+~m~(\{.*?\})(?=~m~\d+~m~|$)"
        for match in re.finditer(pattern, buffer):
            try:
                message = json.loads(match.group(1))
            except json.JSONDecodeError:
                continue
            if message.get("m") != "timescale_update":
                continue
            payload = message.get("p", [])
            updates = payload[1] if len(payload) > 1 else {}
            for row in updates.get("s1", {}).get("s", []):
                values = row.get("v", [])
                if len(values) < 6:
                    continue
                ts, open_, high, low, close, volume = values[:6]
                numeric = (ts, open_, high, low, close)
                if not all(isinstance(value, (int, float)) for value in numeric):
                    continue
                result_by_timestamp[int(ts)] = {
                    "date": datetime.fromtimestamp(int(ts), timezone.utc).isoformat(),
                    "open": round(float(open_), 2),
                    "high": round(float(high), 2),
                    "low": round(float(low), 2),
                    "close": round(float(close), 2),
                    "volume": int(volume or 0),
                }

        result = [result_by_timestamp[key] for key in sorted(result_by_timestamp)]
        logger.info("TradingView history %s/%s: %s bars", symbol, period, len(result))
        return result
    except Exception as exc:
        logger.warning("TradingView history %s/%s failed: %s", symbol, period, exc)
        return []
