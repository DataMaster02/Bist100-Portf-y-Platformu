"""
Analiz endpoint'leri — Hisse Lab
"""
from fastapi import APIRouter, Query
import asyncio
from services.stock_service import _mock_price, fetch_price_targets
from services.sentiment_service import get_sentiment_summary

router = APIRouter()

@router.get("/{symbol}/lab")
async def hisse_lab(symbol: str, months: int = Query(12, ge=1, le=60)):
    symbol = symbol.upper()

    targets, sentiment = await asyncio.gather(
        fetch_price_targets(symbol),
        get_sentiment_summary(symbol),
    )

    price_data    = _mock_price(symbol)
    current_price = price_data.get("price", 0)
    target_prices = [t["target"] for t in targets if t.get("target")]
    actions       = [t["action"] for t in targets if t.get("action")]

    avg_target = sum(target_prices) / len(target_prices) if target_prices else current_price * 1.15
    max_target = max(target_prices) if target_prices else current_price * 1.35
    min_target = min(target_prices) if target_prices else current_price * 0.88

    bull_pct = (max_target - current_price) / current_price * 100 if current_price else 25
    base_pct = (avg_target - current_price) / current_price * 100 if current_price else 12
    bear_pct = (min_target - current_price) / current_price * 100 if current_price else -10

    buy_count  = actions.count("AL")
    hold_count = actions.count("TUT")
    sell_count = actions.count("SAT")
    consensus  = "AL" if buy_count >= hold_count and buy_count >= sell_count else \
                 "SAT" if sell_count > buy_count else "TUT"

    def project(annual_pct: float) -> list:
        monthly = (1 + annual_pct / 100) ** (1 / 12) - 1
        price   = current_price
        return [{"month": m+1, "price": round(price * (1 + monthly) ** (m+1), 2)} for m in range(months)]

    risk_score = min(abs(bull_pct - bear_pct) / 2, 100)

    return {
        "symbol":        symbol,
        "current_price": current_price,
        "targets": {
            "avg": round(avg_target, 2), "max": round(max_target, 2), "min": round(min_target, 2),
            "bull_pct": round(bull_pct, 2), "base_pct": round(base_pct, 2), "bear_pct": round(bear_pct, 2),
        },
        "consensus": {
            "action": consensus, "buy": buy_count, "hold": hold_count,
            "sell": sell_count, "total": len(actions)
        },
        "sentiment":  sentiment if isinstance(sentiment, dict) else {},
        "risk_score": round(risk_score, 1),
        "projections": {
            "bull": project(bull_pct  if bull_pct  > 0 else 25),
            "base": project(base_pct  if base_pct  > 0 else 12),
            "bear": project(bear_pct  if bear_pct  < 0 else -8),
        },
        "institutions": targets,
    }