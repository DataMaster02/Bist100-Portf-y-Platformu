
import asyncio
import aiohttp
import json

async def test_apis():
    results = {}
    
    # Test 1: TradingView Scanner
    try:
        async with aiohttp.ClientSession() as session:
            body = {
                "filter": [{"left": "exchange", "operation": "equal", "right": "BIST"}],
                "columns": ["name","close","change","volume"],
                "range": [0, 3]
            }
            async with session.post(
                "https://scanner.tradingview.com/turkey/scan",
                json=body,
                headers={"Origin":"https://tr.tradingview.com","Referer":"https://tr.tradingview.com/","User-Agent":"Mozilla/5.0"},
                timeout=aiohttp.ClientTimeout(total=8)
            ) as r:
                data = await r.json()
                items = data.get("data", [])
                if items:
                    d = items[0]["d"]
                    results["tradingview"] = f"✅ OK — {d[0]}: {d[1]}"
                else:
                    results["tradingview"] = "❌ Boş veri"
    except Exception as e:
        results["tradingview"] = f"❌ {e}"

    # Test 2: Bigpara
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(
                "https://bigpara.hurriyet.com.tr/api/v1/hisse/info?code=THYAO",
                headers={"Referer":"https://bigpara.hurriyet.com.tr/","User-Agent":"Mozilla/5.0"},
                timeout=aiohttp.ClientTimeout(total=8)
            ) as r:
                data = await r.json()
                d = data.get("data", {})
                price = d.get("alis") or d.get("kapanis")
                if price:
                    results["bigpara"] = f"✅ OK — THYAO: {price}"
                else:
                    results["bigpara"] = f"❌ Fiyat bulunamadı: {list(d.keys())[:5]}"
    except Exception as e:
        results["bigpara"] = f"❌ {e}"

    # Test 3: IsYatirim
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(
                "https://www.isyatirim.com.tr/api/data/equity?symbols=THYAO.E.BIST",
                headers={"Referer":"https://www.isyatirim.com.tr/","User-Agent":"Mozilla/5.0"},
                timeout=aiohttp.ClientTimeout(total=8)
            ) as r:
                text = await r.text()
                data = json.loads(text)
                if data:
                    results["isyatirim"] = f"✅ OK — {data[0]}"
                else:
                    results["isyatirim"] = "❌ Boş"
    except Exception as e:
        results["isyatirim"] = f"❌ {e}"

    # Test 4: Finnet (BIST resmi veri sağlayıcısı)
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(
                "https://api.finnet.com.tr/bist/summary?symbol=THYAO",
                headers={"User-Agent":"Mozilla/5.0"},
                timeout=aiohttp.ClientTimeout(total=8)
            ) as r:
                results["finnet"] = f"HTTP {r.status}"
    except Exception as e:
        results["finnet"] = f"❌ {e}"

    # Test 5: TEFAS / Borsa Istanbul
    try:
        async with aiohttp.ClientSession() as session:
            async with session.get(
                "https://www.borsaistanbul.com/en/sayfa/1068/hisse-fiyatlari",
                headers={"User-Agent":"Mozilla/5.0"},
                timeout=aiohttp.ClientTimeout(total=8)
            ) as r:
                results["bist_web"] = f"HTTP {r.status}"
    except Exception as e:
        results["bist_web"] = f"❌ {e}"

    for k, v in results.items():
        print(f"{k:20s}: {v}")

asyncio.run(test_apis())
