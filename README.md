# 📈 BIST Yatırım Platformu

Türkiye hisse senetleri için gelişmiş masaüstü yatırım takip uygulaması.
**Electron + React + Python FastAPI** mimarisi.

---

## 🏗 Proje Yapısı

```
bist-platform/
├── backend/                    ← Python FastAPI
│   ├── main.py                 # Uygulama girişi
│   ├── requirements.txt        # Python bağımlılıkları
│   ├── routers/
│   │   ├── stocks.py           # Hisse fiyat & bilgi API'leri
│   │   ├── portfolio.py        # Portföy & simülasyon API'leri
│   │   ├── analysis.py         # Hisse Lab, senaryo analizi
│   │   ├── news.py             # Haber & sentiment
│   │   └── financials.py       # Finansal tablolar
│   └── services/
│       ├── stock_service.py    # yfinance + KAP scraping
│       ├── sentiment_service.py# NLP sentiment analizi
│       ├── scheduler.py        # Arka plan veri güncelleme
│       └── database.py         # SQLite yönetimi
│
├── frontend/                   ← React + TypeScript + Tailwind
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx   # Ana sayfa (customize edilebilir)
│   │   │   ├── AllStocks.tsx   # Tüm BIST hisseleri + ısı haritası
│   │   │   ├── StockDetail.tsx # Hisse detay, grafik, KAP, finansallar
│   │   │   ├── Portfolio.tsx   # Portföy takibi + simülasyon
│   │   │   ├── HisseLab.tsx    # Senaryo analizi + radar chart
│   │   │   └── Compare.tsx     # Çoklu hisse/endeks karşılaştırması
│   │   ├── components/
│   │   │   └── common/
│   │   │       └── Layout.tsx  # Sidebar + topbar + ticker
│   │   ├── store/index.ts      # Zustand global state
│   │   └── utils/api.ts        # Axios API istemcisi
│   └── package.json
│
└── electron/
    ├── main.js                 # Electron ana süreç
    └── preload.js              # Context bridge
```

---

## 🚀 Kurulum

### Gereksinimler
- **Python 3.11+**
- **Node.js 18+**
- **npm veya yarn**

### Hızlı Başlangıç

```bash
# Repoyu klonla
git clone <repo-url>
cd bist-platform

# Kurulum scriptini çalıştır
chmod +x setup.sh
./setup.sh
```

### Manuel Kurulum

#### Backend
```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

#### Frontend
```bash
cd frontend
npm install
```

---

## ▶ Çalıştırma

### Geliştirme (Development)

**Terminal 1 — Python Backend:**
```bash
cd backend
source venv/bin/activate
python main.py
# → http://127.0.0.1:8000
# → API docs: http://127.0.0.1:8000/docs
```

**Terminal 2 — Electron + React:**
```bash
cd frontend
npm run dev          # Electron + Vite
# veya
npm run dev:vite     # Sadece web tarayıcısında
```

### Production Build (Masaüstü Uygulama)
```bash
cd frontend
npm run build        # → dist-electron/
```

---

## 🌟 Özellikler

### 📊 Ana Sayfa (Dashboard)
- Sürükle-bırak ile widget düzeni özelleştirme
- İzleme listesi, yükselenler, düşenler
- Portföy özeti kartları
- Canlı endeks göstergesi (BIST30, BIST100, Altın, Gümüş)
- Üstte kayan canlı fiyat bandı (ticker)

### 📈 Hisse Detay
- **Grafik:** 1G / 1H / 1A / 6A / 1Y / 5Y, hacim gösterimi
- **Finansallar:** F/K, F/DD, ROE, borç/özkaynak, kar büyümesi
- **Haberler:** Sentiment analizi (olumlu/olumsuz/nötr renk kodlaması)
- **KAP Bildirimleri:** Direkt KAP'tan özel bildirimler
- **Hedef Fiyatlar:** Aracı kurum Al/Tut/Sat önerileri + potansiyel upside

### 💼 Portföy
- Hisse alım takibi (sembol, adet, ortalama maliyet, tarih)
- Anlık P&L (kar/zarar) hesabı
- **Kazanç Simülasyonu:** 3/6/12/24/36 aylık Boğa-Baz-Ayı senaryoları
- Aylık bileşik getiri projeksiyonu grafiği

### 🔬 Hisse Lab
- Aracı kurum konsensüs analizi
- Risk skoru (0-100)
- Fiyat hedefi dağılım barı (min/ort/max)
- Radar chart (Konsensüs, Upside, Sentiment, Momentum, Risk)
- Çok senaryo fiyat projeksiyon grafiği

### ⚖️ Karşılaştırma
- Birden fazla hisse + endeks aynı anda (normalize %100)
- BIST30, BIST100, Altın, Gümüş, Dolar toggle
- Hazır preset grupları (Bankalar, Büyük Endüstri vs.)
- Getiri, drawdown istatistik tablosu

### 🔍 Tüm Hisseler
- Isı haritası (renk yoğunluğu = değişim %)
- Arama + filtre (yükselenler/düşenler)
- Sütun bazlı sıralama
- 40+ BIST hissesi

---

## 🔌 API Endpoints

```
GET  /api/stocks/prices              → Tüm hisse fiyatları
GET  /api/stocks/{sym}/price         → Anlık fiyat
GET  /api/stocks/{sym}/history       → Tarihsel veri (period=1g|1h|1a|6a|1y|5y)
GET  /api/stocks/{sym}/info          → Şirket bilgileri
GET  /api/stocks/{sym}/targets       → Hedef fiyatlar
GET  /api/stocks/{sym}/compare       → Karşılaştırma verisi
GET  /api/portfolio/                 → Portföy + P&L
POST /api/portfolio/add              → Hisse ekle
POST /api/portfolio/simulate         → Simülasyon
GET  /api/analysis/{sym}/lab         → Hisse Lab analizi
GET  /api/news/{sym}                 → Haberler + sentiment
GET  /api/financials/{sym}           → Finansal tablolar
```

---

## 🔧 Veri Kaynakları

| Kaynak | Veri | Ücretsiz |
|--------|------|---------|
| yfinance | Fiyatlar, tarihsel veri, finansallar | ✅ |
| KAP | Özel bildirimler | ✅ |
| yfinance news | Haberler | ✅ |
| IsYatirim (entegre edilebilir) | Hedef fiyatlar | API key gerekli |

> **Not:** Hedef fiyatlar şu an demo modunda çalışmaktadır. Gerçek IsYatirim API entegrasyonu için `backend/services/stock_service.py` içindeki `fetch_price_targets` fonksiyonunu güncelleyin.

---

## 📦 Kullanılan Teknolojiler

**Backend:** Python 3.11, FastAPI, yfinance, pandas, APScheduler, SQLite, aiosqlite, BeautifulSoup

**Frontend:** React 18, TypeScript, Tailwind CSS, Recharts, Zustand, TanStack Query, Axios, Lucide Icons

**Desktop:** Electron 32, electron-builder

---

## 📅 Geliştirme Yol Haritası

- [ ] TradingView Lightweight Charts entegrasyonu (mum grafiği)
- [ ] Fiyat alarmları (push notification)
- [ ] Portföy performans geçmişi
- [ ] CSV/Excel dışa aktarma
- [ ] Gerçek IsYatirim API entegrasyonu
- [ ] Çoklu portföy desteği
- [ ] Tarama (screener) modülü
