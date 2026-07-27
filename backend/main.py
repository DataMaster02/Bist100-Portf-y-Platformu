from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import uvicorn

from routers import stocks, portfolio, analysis, news, financials, indices
from services.scheduler import start_scheduler, stop_scheduler
from services.database import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    start_scheduler()
    yield
    stop_scheduler()


app = FastAPI(title="BIST Yatırım Platformu API", version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "app://.", "file://"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(stocks.router,    prefix="/api/stocks",    tags=["Hisseler"])
app.include_router(portfolio.router, prefix="/api/portfolio", tags=["Portföy"])
app.include_router(analysis.router,  prefix="/api/analysis",  tags=["Analiz"])
app.include_router(news.router,      prefix="/api/news",      tags=["Haberler"])
app.include_router(financials.router,prefix="/api/financials",tags=["Finansallar"])
app.include_router(indices.router,   prefix="/api/indices",   tags=["Endeksler"])

@app.get("/api/health")
async def health():
    return {"status": "ok", "version": "2.0.0"}

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
