"""
Finansal tablolar — Mock 2026 verileri
"""
from fastapi import APIRouter
import random
from datetime import datetime
from services.stock_service import _get_info, _mock_price

router = APIRouter()

def _mock_financials(symbol: str) -> dict:
    info  = _get_info(symbol)
    price = _mock_price(symbol)["price"]
    rng   = random.Random(symbol + "fins2026")

    base_rev = rng.uniform(5, 120)
    income = []
    for period in ["2025-12-31","2025-09-30","2025-06-30","2025-03-31"]:
        rev   = round(base_rev * (1 + rng.uniform(-0.05, 0.18)), 2)
        gross = round(rev * rng.uniform(0.25, 0.45), 2)
        op    = round(gross * rng.uniform(0.50, 0.80), 2)
        net   = round(op * rng.uniform(0.60, 0.90), 2)
        income.append({
            "period":           period,
            "Total Revenue":    round(rev   * 1e9, 0),
            "Gross Profit":     round(gross * 1e9, 0),
            "Operating Income": round(op    * 1e9, 0),
            "Net Income":       round(net   * 1e9, 0),
            "EBITDA":           round(op * 1.2 * 1e9, 0),
        })

    assets = round(base_rev * rng.uniform(3, 8), 2)
    balance = [{
        "period":               "2025-12-31",
        "Total Assets":         round(assets * 1e9, 0),
        "Total Liabilities":    round(assets * rng.uniform(0.35, 0.65) * 1e9, 0),
        "Stockholders Equity":  round(assets * rng.uniform(0.35, 0.65) * 1e9, 0),
        "Cash":                 round(assets * rng.uniform(0.05, 0.15) * 1e9, 0),
        "Total Debt":           round(assets * rng.uniform(0.10, 0.35) * 1e9, 0),
    }]

    pe  = info.get("pe",  10.0)
    pb  = info.get("pb",  1.5)
    roe = info.get("roe", 0.18)

    return {
        "income_statement": income,
        "balance_sheet":    balance,
        "cashflow":         [],
        "key_metrics": {
            "pe_ratio":        pe,
            "pb_ratio":        pb,
            "ps_ratio":        round(rng.uniform(0.8, 4.5), 2),
            "ev_ebitda":       round(rng.uniform(4, 14), 2),
            "roe":             roe,
            "roa":             round(roe * rng.uniform(0.3, 0.6), 3),
            "profit_margin":   round(rng.uniform(0.08, 0.28), 3),
            "debt_equity":     round(rng.uniform(0.3, 1.8), 2),
            "current_ratio":   round(rng.uniform(1.1, 3.2), 2),
            "revenue_growth":  round(rng.uniform(0.12, 0.45), 3),
            "earnings_growth": round(rng.uniform(0.08, 0.55), 3),
            "dividend_yield":  round(rng.uniform(0.02, 0.08), 3),
            "payout_ratio":    round(rng.uniform(0.15, 0.45), 2),
            "market_cap":      round(price * rng.uniform(1e8, 8e8), 0),
            "enterprise_val":  round(price * rng.uniform(1.2e8, 9e8), 0),
        }
    }


@router.get("/{symbol}")
async def get_financials(symbol: str):
    data = _mock_financials(symbol.upper())
    return {"symbol": symbol.upper(), **data}


@router.get("/{symbol}/summary")
async def get_financial_summary(symbol: str):
    data = _mock_financials(symbol.upper())
    return {"symbol": symbol.upper(), "metrics": data["key_metrics"]}