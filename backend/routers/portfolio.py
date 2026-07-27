"""
Portföy endpoint'leri — alım takibi, P&L, simülasyon
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import asyncio

from services.database import get_db
from services.stock_service import get_current_price

router = APIRouter()


class PortfolioEntry(BaseModel):
    symbol:   str
    shares:   float
    avg_cost: float
    buy_date: str
    notes:    Optional[str] = ""


class SimulationRequest(BaseModel):
    symbol:   str
    shares:   float
    avg_cost: float
    months:   int   = 12
    bull_pct: float = 30.0
    base_pct: float = 15.0
    bear_pct: float = -10.0


@router.get("/")
async def get_portfolio():
    async with get_db() as db:
        cur = await db.execute(
            "SELECT id, symbol, shares, avg_cost, buy_date, notes FROM portfolio ORDER BY buy_date DESC"
        )
        rows = await cur.fetchall()

    if not rows:
        return {"holdings": [], "summary": {"total_cost": 0, "total_value": 0, "total_pnl": 0, "total_pnl_pct": 0}}

    symbols = list({r[1] for r in rows})
    prices_list = await asyncio.gather(*[get_current_price(s) for s in symbols])
    price_map = {p["symbol"]: p.get("price", 0) for p in prices_list}

    holdings = []
    total_cost  = 0
    total_value = 0

    for r in rows:
        rid, symbol, shares, avg_cost, buy_date, notes = r
        current_price = price_map.get(symbol, avg_cost)
        cost    = shares * avg_cost
        value   = shares * current_price
        pnl     = value - cost
        pnl_pct = (pnl / cost * 100) if cost else 0

        holdings.append({
            "id":            rid,
            "symbol":        symbol,
            "shares":        shares,
            "avg_cost":      avg_cost,
            "current_price": current_price,
            "cost":          round(cost, 2),
            "value":         round(value, 2),
            "pnl":           round(pnl, 2),
            "pnl_pct":       round(pnl_pct, 2),
            "buy_date":      buy_date,
            "notes":         notes,
        })
        total_cost  += cost
        total_value += value

    total_pnl = total_value - total_cost
    return {
        "holdings": holdings,
        "summary": {
            "total_cost":     round(total_cost, 2),
            "total_value":    round(total_value, 2),
            "total_pnl":      round(total_pnl, 2),
            "total_pnl_pct":  round(total_pnl / total_cost * 100 if total_cost else 0, 2),
        }
    }


@router.post("/add")
async def add_holding(entry: PortfolioEntry):
    async with get_db() as db:
        await db.execute(
            "INSERT INTO portfolio (symbol, shares, avg_cost, buy_date, notes) VALUES (?,?,?,?,?)",
            (entry.symbol.upper(), entry.shares, entry.avg_cost, entry.buy_date, entry.notes)
        )
        await db.commit()
    return {"message": f"{entry.symbol.upper()} portföye eklendi"}


@router.delete("/{holding_id}")
async def remove_holding(holding_id: int):
    async with get_db() as db:
        await db.execute("DELETE FROM portfolio WHERE id = ?", (holding_id,))
        await db.commit()
    return {"message": "Pozisyon silindi"}


@router.post("/simulate")
async def simulate_earnings(req: SimulationRequest):
    cost = req.shares * req.avg_cost

    def compound(annual_pct: float, months: int) -> list:
        monthly_rate = (1 + annual_pct / 100) ** (1 / 12) - 1
        result = []
        value = cost
        for m in range(1, months + 1):
            value *= (1 + monthly_rate)
            result.append({
                "month":   m,
                "value":   round(value, 2),
                "pnl":     round(value - cost, 2),
                "pnl_pct": round((value - cost) / cost * 100, 2),
            })
        return result

    price_data    = await get_current_price(req.symbol)
    current_price = price_data.get("price", req.avg_cost)
    current_value = req.shares * current_price

    return {
        "symbol":          req.symbol.upper(),
        "shares":          req.shares,
        "avg_cost":        req.avg_cost,
        "total_cost":      round(cost, 2),
        "current_value":   round(current_value, 2),
        "current_pnl":     round(current_value - cost, 2),
        "current_pnl_pct": round((current_value - cost) / cost * 100 if cost else 0, 2),
        "scenarios": {
            "bull": {"label": f"Boğa (+{req.bull_pct:.0f}%/yıl)", "annual_pct": req.bull_pct, "monthly": compound(req.bull_pct, req.months), "final": compound(req.bull_pct, req.months)[-1]},
            "base": {"label": f"Baz (+{req.base_pct:.0f}%/yıl)",  "annual_pct": req.base_pct, "monthly": compound(req.base_pct, req.months), "final": compound(req.base_pct, req.months)[-1]},
            "bear": {"label": f"Ayı ({req.bear_pct:.0f}%/yıl)",   "annual_pct": req.bear_pct, "monthly": compound(req.bear_pct, req.months), "final": compound(req.bear_pct, req.months)[-1]},
        }
    }