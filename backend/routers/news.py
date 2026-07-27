from fastapi import APIRouter, Query
from services.sentiment_service import get_news_with_sentiment, get_sentiment_summary
from services.stock_service import fetch_kap_news

router = APIRouter()

@router.get("/{symbol}")
async def get_news(symbol: str, limit: int = Query(20, le=50)):
    news = await get_news_with_sentiment(symbol.upper(), limit)
    return {"symbol": symbol.upper(), "news": news}

@router.get("/{symbol}/sentiment")
async def get_sentiment(symbol: str):
    data = await get_sentiment_summary(symbol.upper())
    return {"symbol": symbol.upper(), **data}

@router.get("/{symbol}/kap")
async def get_kap(symbol: str):
    news = await fetch_kap_news(symbol.upper())
    return {"symbol": symbol.upper(), "disclosures": news}