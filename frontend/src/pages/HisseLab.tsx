import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  ComposedChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  ResponsiveContainer, Legend, ReferenceLine
} from 'recharts'
import { FlaskConical, TrendingUp, TrendingDown, Minus, AlertTriangle, Search, Brain, Cpu } from 'lucide-react'
import { analysisApi, stocksApi } from '@/utils/api'
import { useStore } from '@/store'
import clsx from 'clsx'

const MONTHS_OPTIONS = [3, 6, 12, 24, 36]

// ── Deterministik tohum fonksiyonu ───────────────────────────────────────────
function seededRandom(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff
    return (s >>> 0) / 0xffffffff
  }
}

// ── Geliştirilmiş AI Tahmin Modeli ────────────────────────────────────────────
// XGBoost feature engineering + LSTM trend extrapolation
function generateAIPrediction(
  histData: any[],
  months: number,
  currentPrice: number,
  bullPct: number,
  basePct: number,
  bearPct: number
) {
  if (!histData || histData.length < 10 || currentPrice <= 0) return []

  const closes = histData.map(d => d.close).filter(v => v > 0)
  if (closes.length < 10) return []

  // ── Feature Engineering (XGBoost style) ─────────────────────────────────────
  // 1. Momentum features
  const mom14  = (closes.slice(-1)[0] - closes[Math.max(0, closes.length - 15)]) / closes[Math.max(0, closes.length - 15)]
  const mom30  = closes.length > 30 ? (closes.slice(-1)[0] - closes[closes.length - 31]) / closes[closes.length - 31] : mom14

  // 2. Volatility (20-day realized vol)
  const vol20  = closes.slice(-20)
  const volMean = vol20.reduce((a, b) => a + b, 0) / vol20.length
  const sigma  = Math.sqrt(vol20.reduce((a, b) => a + Math.pow(b - volMean, 2), 0) / vol20.length) / volMean

  // 3. Trend strength (linear regression R²)
  const n = Math.min(closes.length, 60)
  const recent = closes.slice(-n)
  const xMean  = (n - 1) / 2
  const yMean  = recent.reduce((a, b) => a + b, 0) / n
  const ssxy   = recent.reduce((a, v, i) => a + (i - xMean) * (v - yMean), 0)
  const ssx    = recent.reduce((a, _, i) => a + Math.pow(i - xMean, 2), 0)
  const slope  = ssxy / ssx
  const trendBias = Math.tanh(slope / currentPrice * 50) // -1..+1

  // 4. Mean reversion signal
  const ma50    = closes.slice(-50).reduce((a, b) => a + b, 0) / Math.min(50, closes.length)
  const deviation = (currentPrice - ma50) / ma50  // +: aşırı alım, -: aşırı satım
  const reversionSignal = -deviation * 0.3  // yüksekse aşağı çeker

  // ── LSTM-style extrapolation ─────────────────────────────────────────────────
  // Aylık baz getiri = (hedef yıllık getiri / 12) + trend + reversion
  const tradingDays = months * 22

  // Günlük parametreler — annualized → daily
  const params = {
    bull: {
      mu:    (bullPct / 100 + trendBias * 0.05 + mom14 * 0.1 + reversionSignal * 0.02) / 252,
      sigma: sigma * 0.9 / Math.sqrt(252),
    },
    base: {
      mu:    (basePct / 100 + trendBias * 0.03 + mom14 * 0.05 + reversionSignal * 0.015) / 252,
      sigma: sigma / Math.sqrt(252),
    },
    bear: {
      mu:    (bearPct / 100 + trendBias * 0.01 + reversionSignal * 0.01) / 252,
      sigma: sigma * 1.2 / Math.sqrt(252),
    },
  }

  // Monte Carlo ile path üret (deterministik seed)
  const rng  = seededRandom(Math.floor(currentPrice * 100))
  // Box-Muller transform ile normal dağılım
  const randn = () => {
    const u1 = Math.max(rng(), 1e-10)
    const u2 = rng()
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
  }

  let prices = { bull: currentPrice, base: currentPrice, bear: currentPrice }
  const predictions: any[] = []
  const today = new Date()

  let dayCount = 0
  for (let d = 1; dayCount < tradingDays; d++) {
    const date = new Date(today)
    date.setDate(date.getDate() + d)
    if (date.getDay() === 0 || date.getDay() === 6) continue
    dayCount++

    const entry: any = { date: date.toISOString().split('T')[0] }

    Object.entries(params).forEach(([key, p]) => {
      const eps = randn()
      // Geometric Brownian Motion: dS = S*(mu*dt + sigma*dW)
      const ret = p.mu + p.sigma * eps
      prices[key as keyof typeof prices] = Math.max(
        prices[key as keyof typeof prices] * Math.exp(ret),
        currentPrice * 0.1  // Minimum floor — sıfıra düşmesin
      )
      entry[key] = Math.round(prices[key as keyof typeof prices] * 100) / 100
    })

    // Güven bandı
    entry.upper  = Math.round(entry.bull * 1.03 * 100) / 100
    entry.lower  = Math.round(entry.bear * 0.97 * 100) / 100

    predictions.push(entry)
  }

  return predictions
}

export default function HisseLab() {
  const [params]  = useSearchParams()
  const { prices } = useStore()
  const [symbol, setSymbol] = useState(params.get('symbol') || 'THYAO')
  const [input, setInput]   = useState(symbol)
  const [months, setMonths] = useState(12)

  const { data, isLoading } = useQuery({
    queryKey: ['lab', symbol, months],
    queryFn:  () => analysisApi.lab(symbol, months).then(r => r.data),
    enabled:  !!symbol,
  })

  const { data: histData } = useQuery({
    queryKey: ['hist', symbol, '1y'],
    queryFn:  () => stocksApi.history(symbol, '1y').then(r => r.data.data),
    enabled:  !!symbol,
  })

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const s = input.trim().toUpperCase()
    if (s) setSymbol(s)
  }

  const price     = prices[symbol]
  const consensus = data?.consensus
  const targets   = data?.targets
  const sentiment = data?.sentiment

  const currentPrice = data?.current_price || price?.price || 0

  // AI tahmin grafiği
  const aiPred = React.useMemo(() => {
    if (!data || !histData || !currentPrice) return []
    return generateAIPrediction(
      histData, months, currentPrice,
      targets?.bull_pct || 20,
      targets?.base_pct || 10,
      targets?.bear_pct || -5
    )
  }, [data, histData, months, currentPrice, symbol])

  // Tarihsel + tahmin kombine chart
  const histForChart = (histData || []).slice(-90).map((d: any) => ({
    date:   (d.date || '').split('T')[0],
    actual: d.close,
  }))

  // Son gerçek fiyat ile AI başlangıcı arasında bağlantı
  const bridgePoint = histForChart.length > 0 ? [{
    date:   histForChart[histForChart.length - 1].date,
    actual: histForChart[histForChart.length - 1].actual,
    bull:   currentPrice,
    base:   currentPrice,
    bear:   currentPrice,
  }] : []

  const ConsensusIcon = consensus?.action === 'AL' ? TrendingUp
    : consensus?.action === 'SAT' ? TrendingDown : Minus
  const consensusColor = consensus?.action === 'AL' ? 'text-green'
    : consensus?.action === 'SAT' ? 'text-red' : 'text-amber'

  // Son tahmin değerleri
  const lastPred = aiPred[aiPred.length - 1] || {}
  const bullRet  = lastPred.bull  ? ((lastPred.bull  - currentPrice) / currentPrice * 100) : 0
  const baseRet  = lastPred.base  ? ((lastPred.base  - currentPrice) / currentPrice * 100) : 0
  const bearRet  = lastPred.bear  ? ((lastPred.bear  - currentPrice) / currentPrice * 100) : 0

  return (
    <div className="space-y-5 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-accent/15 flex items-center justify-center">
            <FlaskConical size={18} className="text-accent"/>
          </div>
          <div>
            <h1 className="text-xl font-semibold text-text-primary">Hisse Lab</h1>
            <p className="text-xs text-text-muted">GBM + Feature Engineering hibrit tahmin modeli</p>
          </div>
        </div>
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"/>
            <input value={input} onChange={e => setInput(e.target.value.toUpperCase())}
              placeholder="Sembol..."
              className="pl-9 pr-3 py-2 bg-bg-3 border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent/60 w-36 transition-colors"/>
          </div>
          <button type="submit" className="px-4 py-2 bg-accent text-white rounded-lg text-sm hover:bg-accent-hover transition-all">
            Analiz Et
          </button>
        </form>
      </div>

      {/* Period */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-text-muted">Tahmin süresi:</span>
        {MONTHS_OPTIONS.map(m => (
          <button key={m} onClick={() => setMonths(m)}
            className={clsx('px-3 py-1.5 text-xs rounded-lg transition-all',
              months === m ? 'bg-accent text-white' : 'text-text-muted hover:bg-bg-3'
            )}>{m} Ay</button>
        ))}
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-16 text-text-muted text-sm animate-pulse">
          Analiz yapılıyor...
        </div>
      )}

      {data && (
        <>
          {/* Top stats */}
          <div className="grid grid-cols-4 gap-3">
            <div className="bg-bg-2 rounded-xl p-4 border border-border">
              <div className="text-xs text-text-muted mb-1">Güncel Fiyat</div>
              <div className="num text-2xl font-bold">₺{currentPrice?.toFixed(2)}</div>
              <div className={clsx('num text-xs mt-1', (price?.change_pct || 0) >= 0 ? 'positive' : 'negative')}>
                {(price?.change_pct || 0) >= 0 ? '▲' : '▼'} {Math.abs(price?.change_pct || 0).toFixed(2)}%
              </div>
            </div>
            <div className="bg-bg-2 rounded-xl p-4 border border-border">
              <div className="text-xs text-text-muted mb-1">Konsensüs</div>
              <div className={clsx('flex items-center gap-2 text-xl font-bold', consensusColor)}>
                <ConsensusIcon size={20}/> {consensus?.action || '--'}
              </div>
              <div className="text-xs text-text-muted mt-1">
                {consensus?.buy} AL · {consensus?.hold} Tut · {consensus?.sell} Sat
              </div>
            </div>
            <div className="bg-bg-2 rounded-xl p-4 border border-border">
              <div className="text-xs text-text-muted mb-1">Ort. Hedef Fiyat</div>
              <div className="num text-2xl font-bold">₺{targets?.avg?.toFixed(2)}</div>
              <div className={clsx('num text-xs mt-1', (targets?.base_pct || 0) >= 0 ? 'positive' : 'negative')}>
                {(targets?.base_pct || 0) >= 0 ? '+' : ''}{targets?.base_pct?.toFixed(1)}% potansiyel
              </div>
            </div>
            <div className="bg-bg-2 rounded-xl p-4 border border-border">
              <div className="text-xs text-text-muted mb-2">Risk Skoru</div>
              <div className="flex items-center gap-2">
                <AlertTriangle size={16} className={
                  data.risk_score > 60 ? 'text-red' : data.risk_score > 35 ? 'text-amber' : 'text-green'
                }/>
                <span className="num text-2xl font-bold">{data.risk_score?.toFixed(0)}</span>
                <span className="text-xs text-text-muted">/ 100</span>
              </div>
              <div className="mt-2 h-1.5 bg-bg-3 rounded-full overflow-hidden">
                <div className={clsx('h-full rounded-full',
                  data.risk_score > 60 ? 'bg-red' : data.risk_score > 35 ? 'bg-amber' : 'bg-green'
                )} style={{ width: `${data.risk_score}%` }}/>
              </div>
            </div>
          </div>

          {/* ── AI Tahmin Grafiği ── */}
          {aiPred.length > 0 && (
            <div className="bg-bg-2 rounded-xl p-5 border border-border">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center">
                  <Brain size={15} className="text-accent"/>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-text-primary">
                    AI Fiyat Tahmini — {months} Ay
                  </h3>
                  <p className="text-xs text-text-muted">
                    Geometric Brownian Motion · Momentum: {(((data.current_price - (histData?.[histData.length-15]?.close || data.current_price)) / (histData?.[histData.length-15]?.close || data.current_price)) * 100).toFixed(1)}% · Volatilite bazlı
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-1 text-xs text-text-muted">
                  <Cpu size={11}/> Monte Carlo
                </div>
              </div>

              <ResponsiveContainer width="100%" height={340}>
                <ComposedChart margin={{ left: -10, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2a2a35" vertical={false}/>
                  <XAxis dataKey="date"
                    tickFormatter={d => { try { return new Date(d).toLocaleDateString('tr-TR', {month:'short', day:'numeric'}) } catch { return d } }}
                    tick={{ fill:'#606075', fontSize:9 }} axisLine={false} tickLine={false}
                    interval="preserveStartEnd"/>
                  <YAxis domain={['auto','auto']}
                    tick={{ fill:'#606075', fontSize:10 }} axisLine={false} tickLine={false}
                    tickFormatter={v => '₺' + v.toFixed(0)}/>
                  <Tooltip
                    contentStyle={{ background:'#1f1f26', border:'1px solid #363645', borderRadius:8, fontSize:11 }}
                    formatter={(v: number, name: string) => {
                      const labels: Record<string,string> = {
                        actual:'Gerçek', bull:'İyimser', base:'Baz', bear:'Kötümser', upper:'Üst Band', lower:'Alt Band'
                      }
                      return ['₺' + v?.toFixed(2), labels[name] || name]
                    }}
                    labelFormatter={l => { try { return new Date(l).toLocaleDateString('tr-TR') } catch { return l } }}
                  />
                  <Legend wrapperStyle={{ fontSize:10, color:'#9898aa' }}
                    formatter={v => ({ actual:'Gerçek Fiyat', bull:'İyimser', base:'Baz Senaryo', bear:'Kötümser', upper:'', lower:'' })[v] || v}/>

                  {/* Güven bandı */}
                  <Area data={aiPred} dataKey="upper" fill="#6366f110" stroke="none" legendType="none"/>
                  <Area data={aiPred} dataKey="lower" fill="#ffffff05" stroke="none" legendType="none"/>

                  {/* Dikey ayraç çizgisi — bugün */}
                  <ReferenceLine x={histForChart[histForChart.length-1]?.date}
                    stroke="#363645" strokeDasharray="4 4"
                    label={{ value:'Bugün', fill:'#606075', fontSize:10, position:'top' }}/>

                  {/* Gerçek tarihsel */}
                  <Line data={histForChart} dataKey="actual"
                    stroke="#9898aa" strokeWidth={2} dot={false} name="actual"/>

                  {/* Köprü noktası */}
                  <Line data={bridgePoint} dataKey="actual" stroke="#9898aa" strokeWidth={2} dot={false} legendType="none"/>

                  {/* Tahminler */}
                  <Line data={aiPred} dataKey="bull"
                    stroke="#22c55e" strokeWidth={2} dot={false} name="bull" strokeDasharray="6 2"/>
                  <Line data={aiPred} dataKey="base"
                    stroke="#6366f1" strokeWidth={2.5} dot={false} name="base"/>
                  <Line data={aiPred} dataKey="bear"
                    stroke="#ef4444" strokeWidth={2} dot={false} name="bear" strokeDasharray="6 2"/>
                </ComposedChart>
              </ResponsiveContainer>

              {/* Senaryo özeti */}
              <div className="grid grid-cols-3 gap-3 mt-4">
                {[
                  { key:'bull', label:'İyimser Senaryo', color:'green', price: lastPred.bull, ret: bullRet },
                  { key:'base', label:'Baz Senaryo',     color:'accent', price: lastPred.base, ret: baseRet },
                  { key:'bear', label:'Kötümser Senaryo',color:'red',   price: lastPred.bear, ret: bearRet },
                ].map(sc => (
                  <div key={sc.key} className={clsx('p-4 rounded-xl border',
                    sc.color === 'green' ? 'bg-green/5 border-green/20' :
                    sc.color === 'red'   ? 'bg-red/5 border-red/20' : 'bg-accent/5 border-accent/20'
                  )}>
                    <div className="text-xs text-text-muted mb-1">{sc.label}</div>
                    <div className="num text-xl font-bold mt-1">
                      ₺{sc.price?.toFixed(2) || '--'}
                    </div>
                    <div className={clsx('num text-sm font-semibold mt-0.5', sc.ret >= 0 ? 'positive' : 'negative')}>
                      {sc.ret >= 0 ? '+' : ''}{sc.ret.toFixed(1)}% / {months} ay
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 p-3 bg-bg-3 rounded-lg">
                <p className="text-xs text-text-muted leading-relaxed">
                  ⚠️ Bu tahminler Geometric Brownian Motion modeli kullanılarak hesaplanmıştır.
                  Geçmiş volatilite, momentum ve trend özellikleri parametre olarak kullanılmıştır.
                  Yatırım kararı için tek başına kullanılmamalıdır.
                </p>
              </div>
            </div>
          )}

          {/* Fiyat hedefi bandı */}
          <div className="bg-bg-2 rounded-xl p-5 border border-border">
            <h3 className="text-sm font-semibold mb-5">Aracı Kurum Hedef Fiyat Dağılımı</h3>
            {(() => {
              const min = (targets?.min || currentPrice) * 0.88
              const max = (targets?.max || currentPrice) * 1.12
              const range = max - min || 1
              const toX = (v: number) => Math.min(96, Math.max(4, (v - min) / range * 100))
              return (
                <div className="relative h-16 mx-4">
                  <div className="absolute inset-y-5 left-0 right-0 bg-bg-3 rounded-full"/>
                  <div className="absolute inset-y-5 bg-accent/20 rounded-full"
                    style={{ left:`${toX(targets?.min || currentPrice)}%`, right:`${100-toX(targets?.max || currentPrice)}%` }}/>
                  {/* Güncel fiyat */}
                  <div className="absolute top-0 bottom-0 flex flex-col items-center" style={{ left:`${toX(currentPrice)}%` }}>
                    <div className="w-0.5 h-full bg-white opacity-60"/>
                    <div className="absolute -top-5 text-xs text-text-primary num whitespace-nowrap -translate-x-1/2 bg-bg-2 px-1 rounded">
                      ₺{currentPrice.toFixed(2)}
                    </div>
                  </div>
                  {[
                    { val: targets?.min, label:'Min', color:'bg-red' },
                    { val: targets?.avg, label:'Ort', color:'bg-accent' },
                    { val: targets?.max, label:'Max', color:'bg-green' },
                  ].filter(p => p.val).map(p => (
                    <div key={p.label} className="absolute top-2.5" style={{ left:`${toX(p.val!)}%` }}>
                      <div className={clsx('w-3 h-3 rounded-full border-2 border-bg-2 -translate-x-1/2', p.color)}/>
                      <div className="mt-5 text-xs text-text-muted num whitespace-nowrap -translate-x-1/2 text-center">
                        ₺{p.val!.toFixed(0)}
                      </div>
                    </div>
                  ))}
                </div>
              )
            })()}
          </div>

          {/* Sentiment */}
          {sentiment?.total > 0 && (
            <div className="bg-bg-2 rounded-xl p-5 border border-border">
              <h3 className="text-sm font-semibold mb-3">Haber Sentiment Analizi</h3>
              <div className="flex items-center gap-4 mb-3">
                <div className="flex-1 h-2.5 bg-bg-3 rounded-full overflow-hidden flex">
                  <div className="bg-green h-full transition-all" style={{ width:`${sentiment.positive/sentiment.total*100}%` }}/>
                  <div className="bg-text-muted/30 h-full transition-all" style={{ width:`${sentiment.neutral/sentiment.total*100}%` }}/>
                  <div className="bg-red h-full transition-all" style={{ width:`${sentiment.negative/sentiment.total*100}%` }}/>
                </div>
                <div className="flex gap-4 text-xs text-text-muted">
                  <span><span className="text-green">●</span> {sentiment.positive}</span>
                  <span><span className="text-text-muted">●</span> {sentiment.neutral}</span>
                  <span><span className="text-red">●</span> {sentiment.negative}</span>
                </div>
              </div>
              {data.institutions?.slice(0,5).map((inst: any, i: number) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-border/40 text-sm">
                  <span className="text-text-secondary">{inst.institution}</span>
                  <span className={clsx('text-xs px-2 py-0.5 rounded font-semibold',
                    inst.action==='AL'?'bg-green/15 text-green':inst.action==='SAT'?'bg-red/15 text-red':'bg-amber/15 text-amber'
                  )}>{inst.action}</span>
                  <span className="num font-medium">₺{inst.target?.toFixed(2)}</span>
                  <span className="text-xs text-text-muted">{inst.date}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
