"""
Haber & Sentiment Analiz Servisi
"""
import asyncio
import random
from datetime import datetime, timedelta
from services.stock_service import _get_info

POSITIVE_WORDS = {
    "artış","yükseliş","kar","kazanç","büyüme","rekor","güçlü","olumlu","başarı",
    "ihracat","anlaşma","sözleşme","temettü","beklenti","üstü","yatırım","genişleme",
    "pozitif","al","alım","hedef","yükseldi","arttı","strong","growth","profit","beat"
}
NEGATIVE_WORDS = {
    "düşüş","kayıp","zarar","risk","uyarı","endişe","baskı","gerileme","kriz","sorun",
    "negatif","zayıf","kötü","düştü","azaldı","sat","satış","olumsuz","iflas","borç",
    "loss","decline","warning","weak","sell","debt","enflasyon"
}

MOCK_NEWS_TEMPLATES = {
    "olumlu": [
        "{name} rekor kâr açıkladı, beklentileri aştı",
        "{name} yeni ihracat anlaşması imzaladı",
        "{name} 2025 hedeflerini yüzde 20 aştı",
        "{name} güçlü büyüme rakamlarıyla dikkat çekiyor",
        "Analistler {name} için hedef fiyatı yukarı revize etti",
        "{name} temettü artışı açıkladı",
        "{name} uluslararası piyasalarda büyüme kaydetti",
    ],
    "olumsuz": [
        "{name} kâr tahminleri aşağı revize edildi",
        "{name} zayıf çeyrek sonuçları açıkladı",
        "Analistler {name} için 'sat' tavsiyesi verdi",
        "{name} maliyet baskısıyla karşı karşıya",
        "{name} borçlanma maliyetleri yükseliyor",
    ],
    "nötr": [
        "{name} yönetim kurulu toplantısı yapıldı",
        "{name} 2026 strateji planını açıkladı",
        "{name} genel kurul kararları açıklandı",
        "{name} yeni CFO atandı",
        "{name} sürdürülebilirlik raporu yayımlandı",
        "{name} AR-GE yatırımlarını artırıyor",
    ],
}

SOURCES = [
    "Bloomberg HT","Dünya Gazetesi","Milliyet Ekonomi","Reuters Türkiye",
    "Hürriyet Ekonomi","Sabah Ekonomi","Haberler.com","Investing.com TR"
]


def analyze_sentiment(text: str) -> tuple[float, str]:
    import re
    words = re.findall(r'\w+', text.lower())
    pos = sum(1 for w in words if w in POSITIVE_WORDS)
    neg = sum(1 for w in words if w in NEGATIVE_WORDS)
    total = pos + neg
    if total == 0:
        return 0.0, "nötr"
    score = (pos - neg) / total
    label = "olumlu" if score > 0.2 else "olumsuz" if score < -0.2 else "nötr"
    return round(score, 3), label


async def get_news_with_sentiment(symbol: str, limit: int = 20) -> list[dict]:
    info = _get_info(symbol)
    name = info["name"].split("A.Ş.")[0].split("A.O.")[0].strip()
    rng  = random.Random(symbol + datetime.now().strftime("%Y%m%d"))

    results = []
    labels  = ["olumlu"] * 8 + ["olumsuz"] * 4 + ["nötr"] * 8
    rng.shuffle(labels)

    for label in labels[:limit]:
        tmpl     = rng.choice(MOCK_NEWS_TEMPLATES[label])
        headline = tmpl.format(name=name)
        score, _ = analyze_sentiment(headline)
        published = datetime.now() - timedelta(hours=rng.randint(1, 168))
        results.append({
            "headline":  headline,
            "source":    rng.choice(SOURCES),
            "url":       f"https://www.bloomberght.com/hisse/{symbol.lower()}",
            "published": int(published.timestamp()),
            "sentiment": score,
            "label":     label,
            "thumbnail": "",
        })
    return results


async def get_sentiment_summary(symbol: str) -> dict:
    news   = await get_news_with_sentiment(symbol, limit=20)
    scores = [n["sentiment"] for n in news]
    labels = [n["label"] for n in news]
    return {
        "avg_score": round(sum(scores) / len(scores), 3) if scores else 0,
        "positive":  labels.count("olumlu"),
        "neutral":   labels.count("nötr"),
        "negative":  labels.count("olumsuz"),
        "total":     len(news),
        "news":      news[:10],
    }