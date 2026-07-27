#!/bin/bash
# BIST Platform - Kurulum ve Çalıştırma Scripti
set -e

echo "🚀 BIST Yatırım Platformu kurulumu başlıyor..."

# ─── 1. Python ortamı ──────────────────────────────────────────────────────────
echo ""
echo "📦 Python bağımlılıkları kuruluyor..."
cd backend

# Sanal ortam oluştur
python3 -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

pip install --upgrade pip
pip install -r requirements.txt

echo "✅ Python bağımlılıkları kuruldu"
cd ..

# ─── 2. Node.js / Electron ────────────────────────────────────────────────────
echo ""
echo "📦 Node.js bağımlılıkları kuruluyor..."
cd frontend
npm install
echo "✅ Node bağımlılıkları kuruldu"
cd ..

echo ""
echo "═══════════════════════════════════════════════════"
echo "✅ Kurulum tamamlandı!"
echo ""
echo "Uygulamayı çalıştırmak için:"
echo ""
echo "  Terminal 1 (Backend):"
echo "    cd backend && source venv/bin/activate"
echo "    python main.py"
echo ""
echo "  Terminal 2 (Frontend/Electron):"
echo "    cd frontend && npm run dev"
echo ""
echo "  Sadece web arayüzü:"
echo "    cd frontend && npm run dev:vite"
echo "    → http://localhost:5173"
echo "═══════════════════════════════════════════════════"
