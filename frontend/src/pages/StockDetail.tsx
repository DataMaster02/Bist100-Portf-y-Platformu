import React, { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AreaChart, Area, BarChart, Bar, ComposedChart, Line,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  ReferenceLine, Brush, Legend
} from 'recharts'
import {
  Star, StarOff, ExternalLink, TrendingUp, TrendingDown,
  Building2, Newspaper, Target, FlaskConical, Maximize2,
  Activity, BarChart2, Zap, Eye
} from 'lucide-react'
import { stocksApi, newsApi, financialsApi } from '@/utils/api'
import { useStore } from '@/store'
import clsx from 'clsx'
import toast from 'react-hot-toast'

const PERIODS = [
  { key: '1g', label: '1G' }, { key: '1h', label: '1H' },
  { key: '1a', label: '1A' }, { key: '6a', label: '6A' },
  { key: '1y', label: '1Y' }, { key: '5y', label: '5Y' },
]

const TABS = ['Grafik', 'Ayrıntılı Grafik', 'Teknik Analiz', 'Finansallar', 'Haberler', 'KAP', 'Hedef Fiyatlar']

// ── Teknik İndikatör Hesaplamaları ────────────────────────────────────────────
function calcSMA(data: number[], period: number): (number | null)[] {
  return data.map((_, i) => {
    if (i < period - 1) return null
    const slice = data.slice(i - period + 1, i + 1)
    return slice.reduce((a, b) => a + b, 0) / period
  })
}

function calcEMA(data: number[], period: number): number[] {
  const k = 2 / (period + 1)
  const ema = [data[0]]
  for (let i = 1; i < data.length; i++) {
    ema.push(data[i] * k + ema[i - 1] * (1 - k))
  }
  return ema
}

function calcRSI(data: number[], period = 14): (number | null)[] {
  const changes = data.slice(1).map((v, i) => v - data[i])
  const rsi: (number | null)[] = [null]
  for (let i = 1; i < data.length; i++) {
    if (i < period) { rsi.push(null); continue }
    const slice = changes.slice(i - period, i)
    const gains = slice.filter(c => c > 0).reduce((a, b) => a + b, 0) / period
    const losses = Math.abs(slice.filter(c => c < 0).reduce((a, b) => a + b, 0)) / period
    if (losses === 0) { rsi.push(100); continue }
    const rs = gains / losses
    rsi.push(Math.round(100 - 100 / (1 + rs)))
  }
  return rsi
}

function calcBollinger(data: number[], period = 20, mult = 2) {
  return data.map((_, i) => {
    if (i < period - 1) return { mid: null, upper: null, lower: null }
    const slice = data.slice(i - period + 1, i + 1)
    const mid = slice.reduce((a, b) => a + b, 0) / period
    const std = Math.sqrt(slice.reduce((a, b) => a + Math.pow(b - mid, 2), 0) / period)
    return { mid: round2(mid), upper: round2(mid + mult * std), lower: round2(mid - mult * std) }
  })
}

function calcMACD(data: number[]) {
  const ema12 = calcEMA(data, 12)
  const ema26 = calcEMA(data, 26)
  const macd  = ema12.map((v, i) => round2(v - ema26[i]))
  const signal = calcEMA(macd, 9)
  const hist   = macd.map((v, i) => round2(v - signal[i]))
  return { macd, signal, hist }
}

function round2(v: number) { return Math.round(v * 100) / 100 }

// ── Custom Tooltip ─────────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  return (
    <div className="bg-bg-4 border border-border rounded-xl p-3 text-xs shadow-xl min-w-[160px]">
      <div className="text-text-muted mb-2">{new Date(label).toLocaleDateString('tr-TR', { day:'numeric', month:'short', year:'numeric' })}</div>
      {d?.close  && <div className="flex justify-between gap-4"><span className="text-text-muted">Kapanış</span><span className="num font-bold text-text-primary">{d.close?.toFixed(2)}</span></div>}
      {d?.open   && <div className="flex justify-between gap-4"><span className="text-text-muted">Açılış</span><span className="num">{d.open?.toFixed(2)}</span></div>}
      {d?.high   && <div className="flex justify-between gap-4"><span className="text-text-muted">Yüksek</span><span className="num text-green">{d.high?.toFixed(2)}</span></div>}
      {d?.low    && <div className="flex justify-between gap-4"><span className="text-text-muted">Düşük</span><span className="num text-red">{d.low?.toFixed(2)}</span></div>}
      {d?.volume && <div className="flex justify-between gap-4 mt-1 pt-1 border-t border-border"><span className="text-text-muted">Hacim</span><span className="num text-text-secondary">{(d.volume/1e6).toFixed(1)}M</span></div>}
    </div>
  )
}

export default function StockDetail() {
  const { symbol } = useParams<{ symbol: string }>()
  const sym = (symbol || '').toUpperCase()
  const navigate = useNavigate()
  const { prices, watchlist, addWatch, removeWatch } = useStore()
  const [period, setPeriod] = useState('1y')
  const [activeTab, setTab] = useState('Grafik')
  const [chartType, setChartType] = useState<'area' | 'candle'>('area')
  const [indicators, setIndicators] = useState({ sma20: true, sma50: true, bb: false, volume: true })

  const isWatched = watchlist.includes(sym)
  const price = prices[sym]

  const { data: info }    = useQuery({ queryKey: ['info', sym],     queryFn: () => stocksApi.info(sym).then(r => r.data) })
  const {
    data: history,
    isLoading: historyLoading,
    isError: historyError,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ['hist', sym, period],
    queryFn: () => stocksApi.history(sym, period).then(r => r.data.data),
    refetchInterval: period === '1g' || period === '1h' ? 15_000 : false,
    retry: 2,
  })
  const { data: targets } = useQuery({ queryKey: ['targets', sym],  queryFn: () => stocksApi.targets(sym).then(r => r.data.targets) })
  const { data: news }    = useQuery({ queryKey: ['news', sym],     queryFn: () => newsApi.get(sym).then(r => r.data.news), enabled: activeTab === 'Haberler' })
  const { data: kap }     = useQuery({ queryKey: ['kap', sym],      queryFn: () => newsApi.kap(sym).then(r => r.data.disclosures), enabled: activeTab === 'KAP' })
  const { data: fins }    = useQuery({ queryKey: ['fins', sym],     queryFn: () => financialsApi.get(sym).then(r => r.data), enabled: activeTab === 'Finansallar' })

  const histData = history || []
  const closes = histData.map((d: any) => d.close)
  const first = closes[0] || 0
  const last  = closes[closes.length - 1] || 0
  const chartPos = last >= first

  // Compute indicators
  const sma20 = calcSMA(closes, 20)
  const sma50 = calcSMA(closes, 50)
  const rsi   = calcRSI(closes)
  const bb    = calcBollinger(closes)
  const macd  = calcMACD(closes)

  const chartData = histData.map((d: any, i: number) => ({
    ...d,
    sma20:  sma20[i],
    sma50:  sma50[i],
    bb_mid: bb[i]?.mid,
    bb_up:  bb[i]?.upper,
    bb_lo:  bb[i]?.lower,
    rsi:    rsi[i],
    macd:   macd.macd[i],
    macd_signal: macd.signal[i],
    macd_hist:   macd.hist[i],
  }))

  // Technical analysis signals
  const lastRsi   = rsi.filter(v => v !== null).slice(-1)[0] || 50
  const lastClose = closes[closes.length - 1] || 0
  const lastSma20 = sma20.filter(v => v !== null).slice(-1)[0] || lastClose
  const lastSma50 = sma50.filter(v => v !== null).slice(-1)[0] || lastClose
  const lastMacd  = macd.macd[macd.macd.length - 1] || 0
  const lastSig   = macd.signal[macd.signal.length - 1] || 0

  const techSignals = [
    { name: 'RSI (14)',    value: lastRsi?.toFixed(1), signal: lastRsi > 70 ? 'SAT' : lastRsi < 30 ? 'AL' : 'NÖTR', desc: lastRsi > 70 ? 'Aşırı alım bölgesi' : lastRsi < 30 ? 'Aşırı satım bölgesi' : 'Nötr bölge' },
    { name: 'SMA 20',     value: lastSma20?.toFixed(2), signal: lastClose > lastSma20 ? 'AL' : 'SAT', desc: lastClose > lastSma20 ? 'Fiyat SMA20 üzerinde' : 'Fiyat SMA20 altında' },
    { name: 'SMA 50',     value: lastSma50?.toFixed(2), signal: lastClose > lastSma50 ? 'AL' : 'SAT', desc: lastClose > lastSma50 ? 'Fiyat SMA50 üzerinde' : 'Fiyat SMA50 altında' },
    { name: 'MACD',       value: lastMacd?.toFixed(2), signal: lastMacd > lastSig ? 'AL' : 'SAT', desc: lastMacd > lastSig ? 'MACD sinyal üzerinde' : 'MACD sinyal altında' },
    { name: 'Momentum',   value: ((lastClose - (closes[closes.length - 14] || lastClose)) / (closes[closes.length - 14] || lastClose) * 100).toFixed(2) + '%', signal: lastClose > (closes[closes.length - 14] || lastClose) ? 'AL' : 'SAT', desc: '14 günlük momentum' },
    { name: 'Volatilite', value: (Math.sqrt(closes.slice(-20).reduce((a,b,i,arr) => { const m = arr.reduce((x,y)=>x+y,0)/arr.length; return a + Math.pow(b-m,2) }, 0)/20) / lastClose * 100).toFixed(2) + '%', signal: 'NÖTR', desc: '20 günlük volatilite' },
  ]

  const buySignals  = techSignals.filter(s => s.signal === 'AL').length
  const sellSignals = techSignals.filter(s => s.signal === 'SAT').length
  const overallSignal = buySignals > sellSignals ? 'AL' : sellSignals > buySignals ? 'SAT' : 'NÖTR'

  const toggleWatch = () => {
    if (isWatched) { removeWatch(sym); toast(`${sym} takipten çıkarıldı`) }
    else { addWatch(sym); toast.success(`${sym} takip listesine eklendi`) }
  }

  const metrics = fins?.key_metrics

  return (
    <div className="space-y-4 max-w-7xl">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-text-primary">{sym}</h1>
            {info?.sector && <span className="text-xs text-text-muted bg-bg-3 px-2 py-0.5 rounded-md border border-border">{info.sector}</span>}
          </div>
          <p className="text-sm text-text-secondary mt-0.5">{info?.name || price?.name || sym}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={toggleWatch} className={clsx('flex items-center gap-2 px-3 py-2 rounded-lg text-sm border transition-all',
            isWatched ? 'bg-amber/10 text-amber border-amber/30' : 'bg-bg-3 text-text-muted border-border hover:text-text-primary'
          )}>
            {isWatched ? <Star size={14} fill="currentColor"/> : <StarOff size={14}/>}
            {isWatched ? 'Takipte' : 'Takip Et'}
          </button>
          <button onClick={() => navigate(`/lab?symbol=${sym}`)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm bg-accent/15 text-accent border border-accent/30 hover:bg-accent/25 transition-all">
            <FlaskConical size={14}/> Hisse Lab
          </button>
        </div>
      </div>

      {/* Price bar */}
      <div className="bg-bg-2 rounded-xl p-5 border border-border">
        <div className="flex items-baseline gap-4 flex-wrap">
          <span className="num text-4xl font-bold">{(price?.price || info?.price || '--')?.toFixed ? (price?.price || 0).toFixed(2) : '--'}</span>
          <span className="text-text-muted text-sm">TRY</span>
          <span className={clsx('num text-xl font-semibold', (price?.change_pct ?? 0) >= 0 ? 'positive' : 'negative')}>
            {(price?.change_pct ?? 0) >= 0 ? '▲' : '▼'} {Math.abs(price?.change_pct ?? 0).toFixed(2)}%
          </span>
          <span className={clsx('num text-sm', (price?.change ?? 0) >= 0 ? 'positive' : 'negative')}>
            ({(price?.change ?? 0) >= 0 ? '+' : ''}{(price?.change ?? 0).toFixed(2)} TL)
          </span>
        </div>
        <div className="flex gap-6 mt-3 flex-wrap text-sm">
          {[
            { label: 'Açılış',    val: price?.open?.toFixed(2) },
            { label: 'Yüksek',   val: price?.high?.toFixed(2) },
            { label: 'Düşük',    val: price?.low?.toFixed(2) },
            { label: 'Hacim',    val: price?.volume ? (price.volume >= 1e6 ? (price.volume/1e6).toFixed(1)+'M' : price.volume.toLocaleString('tr-TR')) : '--' },
            { label: '6A Yüksek',val: (price as any)?.high_6m?.toFixed(2) || info?.['52w_high']?.toFixed(2) },
            { label: '6A Düşük', val: (price as any)?.low_6m?.toFixed(2) || info?.['52w_low']?.toFixed(2) },
            { label: 'F/K',      val: (price as any)?.pe_ratio?.toFixed(2) || info?.pe_ratio?.toFixed(2) },
            { label: 'RSI',      val: lastRsi?.toFixed(1) },
          ].map(m => m.val && (
            <div key={m.label} className="text-center">
              <div className="text-xs text-text-muted">{m.label}</div>
              <div className="num font-medium text-text-primary">{m.val}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border overflow-x-auto">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('px-4 py-2 text-sm font-medium transition-all border-b-2 -mb-px whitespace-nowrap',
              activeTab === t ? 'border-accent text-accent' : 'border-transparent text-text-muted hover:text-text-primary'
            )}>
            {t}
          </button>
        ))}
      </div>

      {/* ── Grafik ── */}
      {activeTab === 'Grafik' && (
        <div className="bg-bg-2 rounded-xl p-5 border border-border space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex gap-1">
              {PERIODS.map(p => (
                <button key={p.key} onClick={() => setPeriod(p.key)}
                  className={clsx('px-3 py-1 text-xs rounded-lg transition-all',
                    period === p.key ? 'bg-accent text-white' : 'text-text-muted hover:bg-bg-3'
                  )}>{p.label}</button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-xs">
              {[
                { key: 'sma20', label: 'SMA20', color: '#6366f1' },
                { key: 'sma50', label: 'SMA50', color: '#f59e0b' },
                { key: 'bb',    label: 'BB',    color: '#14b8a6' },
                { key: 'volume',label: 'Hacim', color: '#888' },
              ].map(ind => (
                <button key={ind.key}
                  onClick={() => setIndicators(v => ({ ...v, [ind.key]: !v[ind.key as keyof typeof v] }))}
                  className={clsx('px-2 py-1 rounded border transition-all', (indicators as any)[ind.key]
                    ? 'border-transparent text-white'
                    : 'border-border text-text-muted'
                  )}
                  style={(indicators as any)[ind.key] ? { background: ind.color } : {}}>
                  {ind.label}
                </button>
              ))}
            </div>
          </div>

          {historyLoading && (
            <div className="h-[380px] flex items-center justify-center text-sm text-text-muted">
              Gerçek piyasa verisi yükleniyor...
            </div>
          )}
          {historyError && (
            <div className="h-[380px] flex flex-col gap-3 items-center justify-center text-sm text-text-muted">
              <span>Grafik verisi şu anda alınamadı.</span>
              <button onClick={() => refetchHistory()}
                className="px-3 py-1.5 rounded-lg bg-accent text-white">Tekrar dene</button>
            </div>
          )}
          {!historyLoading && !historyError && chartData.length === 0 && (
            <div className="h-[380px] flex items-center justify-center text-sm text-text-muted">
              Bu dönem için işlem verisi bulunamadı.
            </div>
          )}
          {!historyLoading && !historyError && chartData.length > 0 && <>
          <ResponsiveContainer width="100%" height={380}>
            <ComposedChart data={chartData} margin={{ left: -10, right: 10 }}>
              <defs>
                <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={chartPos ? '#22c55e' : '#ef4444'} stopOpacity={0.2}/>
                  <stop offset="95%" stopColor={chartPos ? '#22c55e' : '#ef4444'} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2a35" vertical={false}/>
              <XAxis dataKey="date" tickFormatter={d => new Date(d).toLocaleDateString('tr-TR',{month:'short',day:'numeric'})}
                tick={{fill:'#606075',fontSize:10}} axisLine={false} tickLine={false} interval="preserveStartEnd"/>
              <YAxis yAxisId="price" domain={['auto','auto']} tick={{fill:'#606075',fontSize:10}} axisLine={false} tickLine={false} tickFormatter={v=>v.toFixed(0)}/>
              <Tooltip content={<ChartTooltip/>}/>
              <Brush dataKey="date" height={24} stroke="#363645" fill="#141417" tickFormatter={d=>new Date(d).toLocaleDateString('tr-TR',{month:'short'})}/>
              <ReferenceLine yAxisId="price" y={first} stroke="#363645" strokeDasharray="4 4"/>
              {indicators.bb && <>
                <Area yAxisId="price" type="monotone" dataKey="bb_up" fill="#14b8a615" stroke="#14b8a640" strokeWidth={1} dot={false}/>
                <Area yAxisId="price" type="monotone" dataKey="bb_lo" fill="#14b8a615" stroke="#14b8a640" strokeWidth={1} dot={false}/>
                <Line yAxisId="price" type="monotone" dataKey="bb_mid" stroke="#14b8a6" strokeWidth={1} dot={false}/>
              </>}
              <Area yAxisId="price" type="monotone" dataKey="close"
                stroke={chartPos ? '#22c55e' : '#ef4444'} strokeWidth={2}
                fill="url(#cg)" dot={false}
                activeDot={{r:4, fill: chartPos ? '#22c55e' : '#ef4444', strokeWidth:0}}/>
              {indicators.sma20 && <Line yAxisId="price" type="monotone" dataKey="sma20" stroke="#6366f1" strokeWidth={1.5} dot={false} connectNulls/>}
              {indicators.sma50 && <Line yAxisId="price" type="monotone" dataKey="sma50" stroke="#f59e0b" strokeWidth={1.5} dot={false} connectNulls/>}
            </ComposedChart>
          </ResponsiveContainer>

          {indicators.volume && (
            <ResponsiveContainer width="100%" height={60}>
              <BarChart data={chartData} margin={{left:-10,right:10}}>
                <Bar dataKey="volume" fill="#363645" radius={[2,2,0,0]}/>
                <XAxis hide/><YAxis hide/>
              </BarChart>
            </ResponsiveContainer>
          )}
          </>}
        </div>
      )}

      {/* ── Ayrıntılı Grafik ── */}
      {activeTab === 'Ayrıntılı Grafik' && (
        <div className="space-y-4">
          {/* RSI */}
          <div className="bg-bg-2 rounded-xl p-4 border border-border">
            <div className="flex items-center gap-2 mb-3">
              <Activity size={14} className="text-accent"/>
              <span className="text-sm font-semibold">RSI (14)</span>
              <span className={clsx('ml-auto text-xs px-2 py-0.5 rounded font-bold',
                lastRsi > 70 ? 'bg-red/15 text-red' : lastRsi < 30 ? 'bg-green/15 text-green' : 'bg-bg-3 text-text-muted'
              )}>{lastRsi?.toFixed(1)} — {lastRsi > 70 ? 'Aşırı Alım' : lastRsi < 30 ? 'Aşırı Satım' : 'Nötr'}</span>
            </div>
            <ResponsiveContainer width="100%" height={120}>
              <ComposedChart data={chartData} margin={{left:-10,right:10}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a35" vertical={false}/>
                <XAxis dataKey="date" tickFormatter={d=>new Date(d).toLocaleDateString('tr-TR',{month:'short',day:'numeric'})} tick={{fill:'#606075',fontSize:9}} axisLine={false} tickLine={false} interval="preserveStartEnd"/>
                <YAxis domain={[0,100]} tick={{fill:'#606075',fontSize:9}} axisLine={false} tickLine={false}/>
                <Tooltip contentStyle={{background:'#1f1f26',border:'1px solid #363645',borderRadius:8,fontSize:11}} formatter={(v:number)=>[v?.toFixed(1),'RSI']}/>
                <ReferenceLine y={70} stroke="#ef444450" strokeDasharray="4 4"/>
                <ReferenceLine y={30} stroke="#22c55e50" strokeDasharray="4 4"/>
                <ReferenceLine y={50} stroke="#36364560" strokeDasharray="2 4"/>
                <Line type="monotone" dataKey="rsi" stroke="#6366f1" strokeWidth={2} dot={false} connectNulls/>
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* MACD */}
          <div className="bg-bg-2 rounded-xl p-4 border border-border">
            <div className="flex items-center gap-2 mb-3">
              <Zap size={14} className="text-amber"/>
              <span className="text-sm font-semibold">MACD (12,26,9)</span>
              <span className={clsx('ml-auto text-xs px-2 py-0.5 rounded font-bold',
                lastMacd > lastSig ? 'bg-green/15 text-green' : 'bg-red/15 text-red'
              )}>{lastMacd > lastSig ? 'Yükseliş Sinyali' : 'Düşüş Sinyali'}</span>
            </div>
            <ResponsiveContainer width="100%" height={120}>
              <ComposedChart data={chartData} margin={{left:-10,right:10}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a35" vertical={false}/>
                <XAxis dataKey="date" tickFormatter={d=>new Date(d).toLocaleDateString('tr-TR',{month:'short',day:'numeric'})} tick={{fill:'#606075',fontSize:9}} axisLine={false} tickLine={false} interval="preserveStartEnd"/>
                <YAxis tick={{fill:'#606075',fontSize:9}} axisLine={false} tickLine={false}/>
                <Tooltip contentStyle={{background:'#1f1f26',border:'1px solid #363645',borderRadius:8,fontSize:11}}/>
                <ReferenceLine y={0} stroke="#36364580"/>
                <Bar dataKey="macd_hist" fill="#6366f1" opacity={0.6} radius={[2,2,0,0]}/>
                <Line type="monotone" dataKey="macd"        stroke="#6366f1" strokeWidth={2} dot={false} connectNulls/>
                <Line type="monotone" dataKey="macd_signal" stroke="#f59e0b" strokeWidth={1.5} dot={false} connectNulls strokeDasharray="4 2"/>
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          {/* Bollinger + Price */}
          <div className="bg-bg-2 rounded-xl p-4 border border-border">
            <div className="flex items-center gap-2 mb-3">
              <BarChart2 size={14} className="text-teal"/>
              <span className="text-sm font-semibold">Bollinger Bantları (20, 2σ)</span>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <ComposedChart data={chartData} margin={{left:-10,right:10}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2a35" vertical={false}/>
                <XAxis dataKey="date" tickFormatter={d=>new Date(d).toLocaleDateString('tr-TR',{month:'short',day:'numeric'})} tick={{fill:'#606075',fontSize:9}} axisLine={false} tickLine={false} interval="preserveStartEnd"/>
                <YAxis domain={['auto','auto']} tick={{fill:'#606075',fontSize:9}} axisLine={false} tickLine={false} tickFormatter={v=>v.toFixed(0)}/>
                <Tooltip content={<ChartTooltip/>}/>
                <Area type="monotone" dataKey="bb_up" fill="#14b8a610" stroke="#14b8a650" strokeWidth={1} dot={false}/>
                <Area type="monotone" dataKey="bb_lo" fill="#14b8a610" stroke="#14b8a650" strokeWidth={1} dot={false}/>
                <Line type="monotone" dataKey="bb_mid" stroke="#14b8a6" strokeWidth={1} dot={false} connectNulls strokeDasharray="4 2"/>
                <Line type="monotone" dataKey="close" stroke={chartPos?'#22c55e':'#ef4444'} strokeWidth={2} dot={false}/>
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* ── Teknik Analiz ── */}
      {activeTab === 'Teknik Analiz' && (
        <div className="space-y-4">
          {/* Overall signal */}
          <div className={clsx('rounded-xl p-5 border text-center',
            overallSignal === 'AL' ? 'bg-green/5 border-green/20' :
            overallSignal === 'SAT' ? 'bg-red/5 border-red/20' : 'bg-bg-2 border-border'
          )}>
            <div className="text-text-muted text-sm mb-1">Genel Teknik Görünüm</div>
            <div className={clsx('text-4xl font-black mb-2',
              overallSignal === 'AL' ? 'text-green' : overallSignal === 'SAT' ? 'text-red' : 'text-text-muted'
            )}>{overallSignal}</div>
            <div className="flex justify-center gap-6 text-sm">
              <span className="text-green">{buySignals} AL sinyali</span>
              <span className="text-text-muted">{techSignals.filter(s=>s.signal==='NÖTR').length} Nötr</span>
              <span className="text-red">{sellSignals} SAT sinyali</span>
            </div>
          </div>

          {/* Signal cards - Trend */}
          <div className="bg-bg-2 rounded-xl p-4 border border-border">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><TrendingUp size={14} className="text-accent"/> Trend İndikatörleri</h3>
            <div className="grid grid-cols-2 gap-3">
              {techSignals.slice(1,4).map(s => (
                <div key={s.name} className="flex items-center justify-between p-3 bg-bg-3 rounded-lg">
                  <div>
                    <div className="text-xs font-semibold text-text-primary">{s.name}</div>
                    <div className="text-xs text-text-muted mt-0.5">{s.desc}</div>
                    <div className="num text-xs text-text-secondary mt-0.5">{s.value}</div>
                  </div>
                  <span className={clsx('text-xs px-2 py-1 rounded font-bold',
                    s.signal === 'AL' ? 'bg-green/15 text-green' : s.signal === 'SAT' ? 'bg-red/15 text-red' : 'bg-bg-2 text-text-muted'
                  )}>{s.signal}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Momentum */}
          <div className="bg-bg-2 rounded-xl p-4 border border-border">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><Zap size={14} className="text-amber"/> Momentum</h3>
            <div className="grid grid-cols-2 gap-3">
              {techSignals.slice(0,2).map(s => (
                <div key={s.name} className="flex items-center justify-between p-3 bg-bg-3 rounded-lg">
                  <div>
                    <div className="text-xs font-semibold text-text-primary">{s.name}</div>
                    <div className="text-xs text-text-muted mt-0.5">{s.desc}</div>
                    <div className="num text-xs text-text-secondary mt-0.5">{s.value}</div>
                  </div>
                  <span className={clsx('text-xs px-2 py-1 rounded font-bold',
                    s.signal === 'AL' ? 'bg-green/15 text-green' : s.signal === 'SAT' ? 'bg-red/15 text-red' : 'bg-bg-2 text-text-muted'
                  )}>{s.signal}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Volatility & Volume */}
          <div className="bg-bg-2 rounded-xl p-4 border border-border">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><Activity size={14} className="text-teal"/> Volatilite & Hacim</h3>
            <div className="grid grid-cols-2 gap-3">
              {techSignals.slice(4).map(s => (
                <div key={s.name} className="flex items-center justify-between p-3 bg-bg-3 rounded-lg">
                  <div>
                    <div className="text-xs font-semibold text-text-primary">{s.name}</div>
                    <div className="text-xs text-text-muted mt-0.5">{s.desc}</div>
                    <div className="num text-xs text-text-secondary mt-0.5">{s.value}</div>
                  </div>
                  <span className="text-xs px-2 py-1 rounded font-bold bg-bg-2 text-text-muted">{s.signal}</span>
                </div>
              ))}
              {/* Volume trend */}
              <div className="flex items-center justify-between p-3 bg-bg-3 rounded-lg">
                <div>
                  <div className="text-xs font-semibold text-text-primary">Hacim Trendi</div>
                  <div className="text-xs text-text-muted mt-0.5">Son 5 vs önceki 5 gün</div>
                  <div className="num text-xs text-text-secondary mt-0.5">
                    {(() => { const vols = histData.map((d:any) => d.volume); const r5 = vols.slice(-5).reduce((a:number,b:number)=>a+b,0)/5; const p5 = vols.slice(-10,-5).reduce((a:number,b:number)=>a+b,0)/5; return r5 > p5 ? '+' + ((r5-p5)/p5*100).toFixed(1) + '%' : ((r5-p5)/p5*100).toFixed(1) + '%' })()}
                  </div>
                </div>
                <span className={clsx('text-xs px-2 py-1 rounded font-bold', 'bg-accent/15 text-accent')}>
                  {(() => { const vols = histData.map((d:any) => d.volume); const r5 = vols.slice(-5).reduce((a:number,b:number)=>a+b,0)/5; const p5 = vols.slice(-10,-5).reduce((a:number,b:number)=>a+b,0)/5; return r5 > p5 ? 'ARTIYOR' : 'AZALIYOR' })()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Finansallar ── */}
      {activeTab === 'Finansallar' && (
        <div className="space-y-4">
          {metrics && (
            <div className="grid grid-cols-4 gap-3">
              {[
                { label: 'F/K',            val: metrics.pe_ratio?.toFixed(2) },
                { label: 'F/DD',           val: metrics.pb_ratio?.toFixed(2) },
                { label: 'EV/FAVÖK',       val: metrics.ev_ebitda?.toFixed(2) },
                { label: 'Temettü Verimi', val: metrics.dividend_yield ? (metrics.dividend_yield*100).toFixed(2)+'%' : '--' },
                { label: 'Özkaynak Getirisi', val: metrics.roe ? (metrics.roe*100).toFixed(2)+'%' : '--' },
                { label: 'Net Kar Marjı',  val: metrics.profit_margin ? (metrics.profit_margin*100).toFixed(2)+'%' : '--' },
                { label: 'Borç/Özkaynak', val: metrics.debt_equity?.toFixed(2) },
                { label: 'Cari Oran',      val: metrics.current_ratio?.toFixed(2) },
                { label: 'Gelir Büyümesi', val: metrics.revenue_growth ? (metrics.revenue_growth*100).toFixed(2)+'%' : '--' },
                { label: 'Kar Büyümesi',   val: metrics.earnings_growth ? (metrics.earnings_growth*100).toFixed(2)+'%' : '--' },
                { label: 'Piyasa Değeri',  val: metrics.market_cap ? '₺'+(metrics.market_cap/1e9).toFixed(2)+'Mrd' : '--' },
                { label: 'Çalışan',        val: info?.employees?.toLocaleString('tr-TR') },
              ].map(m => (
                <div key={m.label} className="bg-bg-3 rounded-xl p-3 border border-border">
                  <div className="text-xs text-text-muted mb-1">{m.label}</div>
                  <div className="num font-semibold text-text-primary">{m.val ?? '--'}</div>
                </div>
              ))}
            </div>
          )}
          {fins?.income_statement?.length > 0 && (
            <div className="bg-bg-2 rounded-xl p-5 border border-border overflow-x-auto">
              <h3 className="text-sm font-semibold mb-3">Gelir Tablosu</h3>
              <table className="w-full text-xs">
                <thead><tr className="border-b border-border text-text-muted">
                  {['Kalem','2025 Q4','2025 Q3','2025 Q2','2025 Q1'].map(h=><th key={h} className="text-left py-2 pr-4">{h}</th>)}
                </tr></thead>
                <tbody>
                  {['Total Revenue','Gross Profit','Operating Income','Net Income','EBITDA'].map(row=>(
                    <tr key={row} className="border-b border-border/40 hover:bg-bg-3">
                      <td className="py-2 pr-4 text-text-secondary">{row}</td>
                      {fins.income_statement.slice(0,4).map((d:any,i:number)=>(
                        <td key={i} className="py-2 pr-4 num">{d[row] ? (d[row]/1e9).toFixed(2)+'Mrd' : '--'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {info?.description && (
            <div className="bg-bg-2 rounded-xl p-5 border border-border">
              <h3 className="text-sm font-semibold mb-2 flex items-center gap-2"><Building2 size={14}/> Şirket Hakkında</h3>
              <p className="text-sm text-text-secondary leading-relaxed">{info.description}</p>
              {info.website && <a href={info.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 mt-2 text-xs text-accent hover:underline">{info.website} <ExternalLink size={11}/></a>}
            </div>
          )}
        </div>
      )}

      {/* ── Haberler ── */}
      {activeTab === 'Haberler' && (
        <div className="space-y-2">
          {(news || []).map((n: any, i: number) => (
            <a key={i} href={n.url} target="_blank" rel="noreferrer"
              className="flex items-start gap-3 p-4 bg-bg-2 rounded-xl border border-border hover:border-border-light transition-all group">
              <div className={clsx('mt-1 w-2 h-2 rounded-full flex-shrink-0 mt-2',
                n.label==='olumlu' ? 'bg-green' : n.label==='olumsuz' ? 'bg-red' : 'bg-text-muted'
              )}/>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-text-primary group-hover:text-accent transition-colors">{n.headline}</p>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-xs text-text-muted">{n.source}</span>
                  <span className={clsx('text-xs px-1.5 py-0.5 rounded font-medium',
                    n.label==='olumlu' ? 'bg-green/10 text-green' : n.label==='olumsuz' ? 'bg-red/10 text-red' : 'bg-bg-3 text-text-muted'
                  )}>{n.label}</span>
                </div>
              </div>
              <ExternalLink size={13} className="text-text-muted group-hover:text-accent flex-shrink-0 transition-colors"/>
            </a>
          ))}
          {!news?.length && <p className="text-center py-8 text-text-muted text-sm">Haber bulunamadı</p>}
        </div>
      )}

      {/* ── KAP ── */}
      {activeTab === 'KAP' && (
        <div className="space-y-2">
          {(kap || []).map((k: any, i: number) => (
            <a key={i} href={k.url} target="_blank" rel="noreferrer"
              className="flex items-center gap-4 p-4 bg-bg-2 rounded-xl border border-border hover:border-border-light transition-all">
              <span className="num text-xs text-text-muted w-24 flex-shrink-0">{k.date}</span>
              <span className="text-xs bg-bg-3 px-2 py-0.5 rounded text-accent border border-border flex-shrink-0">{k.type}</span>
              <span className="text-sm text-text-primary flex-1">{k.subject}</span>
              <ExternalLink size={13} className="text-text-muted flex-shrink-0"/>
            </a>
          ))}
          {!kap?.length && <div className="text-center py-8">
            <p className="text-text-muted text-sm">KAP bildirimleri yükleniyor...</p>
            <a href={`https://www.kap.org.tr/tr/Bildirim/Liste?symbol=${sym}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 mt-2 text-xs text-accent hover:underline">KAP'ta görüntüle <ExternalLink size={11}/></a>
          </div>}
        </div>
      )}

      {/* ── Hedef Fiyatlar ── */}
      {activeTab === 'Hedef Fiyatlar' && (
        <div className="bg-bg-2 rounded-xl p-5 border border-border">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2"><Target size={14} className="text-accent"/> Aracı Kurum Beklentileri</h3>
          <div className="space-y-2">
            {(targets || []).map((t: any, i: number) => {
              const cp = price?.price || 0
              const upside = cp && t.target ? ((t.target-cp)/cp*100) : 0
              return (
                <div key={i} className="flex items-center gap-4 p-3 bg-bg-3 rounded-lg">
                  <span className="text-sm font-medium text-text-primary w-36">{t.institution}</span>
                  <span className={clsx('text-xs px-2 py-0.5 rounded font-semibold',
                    t.action==='AL' ? 'bg-green/15 text-green' : t.action==='SAT' ? 'bg-red/15 text-red' : 'bg-amber/15 text-amber'
                  )}>{t.action}</span>
                  <span className="num font-semibold flex-1">₺{t.target?.toFixed(2)}</span>
                  <span className={clsx('num text-sm', upside>=0?'positive':'negative')}>{upside>=0?'+':''}{upside.toFixed(1)}%</span>
                  <span className="text-xs text-text-muted">{t.date}</span>
                </div>
              )
            })}
          </div>
          {targets?.length > 0 && (
            <div className="mt-5 pt-4 border-t border-border grid grid-cols-3 gap-3">
              {[
                { label:'Ortalama Hedef', val:'₺'+(targets.reduce((s:number,t:any)=>s+t.target,0)/targets.length).toFixed(2), color:'text-text-primary' },
                { label:'En Yüksek',      val:'₺'+Math.max(...targets.map((t:any)=>t.target)).toFixed(2), color:'positive' },
                { label:'En Düşük',       val:'₺'+Math.min(...targets.map((t:any)=>t.target)).toFixed(2), color:'negative' },
              ].map(c => (
                <div key={c.label} className="text-center p-3 bg-bg-3 rounded-lg">
                  <div className="text-xs text-text-muted mb-1">{c.label}</div>
                  <div className={clsx('num text-lg font-bold', c.color)}>{c.val}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
