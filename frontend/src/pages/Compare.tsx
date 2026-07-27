import React, { useState, useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Legend, ReferenceLine
} from 'recharts'
import { Plus, X, GitCompare, RefreshCw } from 'lucide-react'
import { stocksApi } from '@/utils/api'
import { useStore } from '@/store'
import clsx from 'clsx'

const COLORS = ['#6366f1','#22c55e','#f59e0b','#ef4444','#14b8a6','#ec4899','#8b5cf6','#f97316']

const PRESETS = [
  { label: 'THYAO vs BIST30',  symbols: ['THYAO'],                         indices: ['XU030'] },
  { label: 'Bankalar',         symbols: ['GARAN','AKBNK','YKBNK','VAKBN'],  indices: [] },
  { label: 'Holding',          symbols: ['KCHOL','SAHOL','DOHOL'],          indices: ['XU030'] },
  { label: 'Sanayi devleri',   symbols: ['EREGL','TUPRS','PETKM'],          indices: ['XU030'] },
  { label: 'Hisse vs Altın',   symbols: ['THYAO','KOZAL'],                  indices: ['GOLD'] },
]

const PERIODS = [
  { key: '1h', label: '1H' },
  { key: '1a', label: '1A' },
  { key: '6a', label: '6A' },
  { key: '1y', label: '1Y' },
  { key: '5y', label: '5Y' },
]

// Endeks → history API sembolü eşlemesi
const INDEX_SYMBOL_MAP: Record<string, string> = {
  'XU030': 'XU030',
  'XU100': 'XU100',
  'GOLD':  'GOLD',
  'SILVER':'SILVER',
  'DOLAR': 'USDTRY',
}

const INDEX_LABELS: Record<string, string> = {
  'XU030':  'BIST 30',
  'XU100':  'BIST 100',
  'GOLD':   'Altın (TL)',
  'SILVER': 'Gümüş (TL)',
  'DOLAR':  'Dolar/TL',
}

export default function Compare() {
  const { prices } = useStore()
  const [symbols, setSymbols]   = useState(['THYAO', 'SISE'])
  const [indices, setIndices]   = useState<string[]>(['XU030'])
  const [period, setPeriod]     = useState('1y')
  const [inputSym, setInput]    = useState('')

  // Tüm anahtar liste (hisse + endeks)
  const allKeys = useMemo(() => [...new Set([...symbols, ...indices])], [symbols, indices])

  // useQueries — hook kuralı ihlali yok
  const results = useQueries({
    queries: allKeys.map(key => ({
      queryKey: ['hist_compare', key, period],
      queryFn:  async () => {
        const apiSym = INDEX_SYMBOL_MAP[key] || key
        const resp   = await stocksApi.history(apiSym, period)
        return { key, data: resp.data.data as any[] }
      },
      staleTime: 60_000,
      retry: 1,
    }))
  })

  const isLoading = results.some(r => r.isLoading)

  // Normalize edilmiş chart verisi
  const chartData = useMemo(() => {
    const dateMap: Record<string, Record<string, number>> = {}

    results.forEach(r => {
      if (!r.data) return
      const { key, data } = r.data
      if (!data || data.length < 2) return
      const first = data[0]?.close
      if (!first || first === 0) return

      data.forEach((bar: any) => {
        const date = (bar.date || '').split('T')[0]
        if (!date) return
        if (!dateMap[date]) dateMap[date] = {}
        dateMap[date][key] = Math.round(bar.close / first * 10000) / 100
      })
    })

    return Object.entries(dateMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({ date, ...vals }))
  }, [results.map(r => r.dataUpdatedAt).join('|'), period])

  const hasData = chartData.length > 1

  // İstatistikler
  const stats = useMemo(() => allKeys.map((key, i) => {
    const vals = chartData.map(d => (d as any)[key]).filter((v): v is number => typeof v === 'number')
    if (!vals.length) return null
    const ret = vals[vals.length - 1] - 100
    const max = Math.max(...vals) - 100
    const min = Math.min(...vals) - 100
    const p   = prices[key] || prices[INDEX_SYMBOL_MAP[key] || key]
    const label = INDEX_LABELS[key] || key
    return { key, label, ret, price: p?.price, change_pct: p?.change_pct, max, min, color: COLORS[i % COLORS.length] }
  }).filter(Boolean), [chartData, allKeys, prices])

  const addSymbol = () => {
    const s = inputSym.trim().toUpperCase()
    if (s && !symbols.includes(s) && s.length <= 8) {
      setSymbols(prev => [...prev, s])
    }
    setInput('')
  }

  const toggleIndex = (idx: string) => {
    setIndices(prev =>
      prev.includes(idx) ? prev.filter(x => x !== idx) : [...prev, idx]
    )
  }

  const applyPreset = (p: typeof PRESETS[0]) => {
    setSymbols(p.symbols)
    setIndices(p.indices)
  }

  return (
    <div className="space-y-5 max-w-6xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-accent/15 flex items-center justify-center">
          <GitCompare size={18} className="text-accent"/>
        </div>
        <div>
          <h1 className="text-xl font-semibold text-text-primary">Karşılaştırma</h1>
          <p className="text-xs text-text-muted">Normalize getiri — başlangıç = 100</p>
        </div>
        {isLoading && <RefreshCw size={14} className="ml-auto text-accent animate-spin"/>}
      </div>

      {/* Presets */}
      <div className="flex gap-2 flex-wrap">
        {PRESETS.map(p => (
          <button key={p.label} onClick={() => applyPreset(p)}
            className="px-3 py-1.5 text-xs rounded-lg bg-bg-3 text-text-muted border border-border hover:text-text-primary hover:border-border-light transition-all">
            {p.label}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="bg-bg-2 rounded-xl p-4 border border-border space-y-3">
        {/* Period */}
        <div className="flex items-center gap-3">
          <span className="text-xs text-text-muted w-20 flex-shrink-0">Dönem:</span>
          <div className="flex gap-1">
            {PERIODS.map(p => (
              <button key={p.key} onClick={() => setPeriod(p.key)}
                className={clsx('px-3 py-1 text-xs rounded-lg transition-all',
                  period === p.key ? 'bg-accent text-white' : 'text-text-muted hover:bg-bg-3'
                )}>{p.label}</button>
            ))}
          </div>
        </div>

        {/* Symbols */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-text-muted w-20 flex-shrink-0">Hisseler:</span>
          {symbols.map((s, i) => (
            <span key={s} className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold border"
              style={{ borderColor: COLORS[i % COLORS.length]+'60', color: COLORS[i % COLORS.length], background: COLORS[i % COLORS.length]+'15' }}>
              {s}
              <button onClick={() => setSymbols(prev => prev.filter(x => x !== s))}><X size={10}/></button>
            </span>
          ))}
          <div className="flex gap-1">
            <input value={inputSym} onChange={e => setInput(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && addSymbol()}
              placeholder="EKLE..." maxLength={8}
              className="w-20 px-2 py-1 bg-bg-3 border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent/60"/>
            <button onClick={addSymbol}
              className="p-1.5 rounded-lg bg-accent text-white hover:bg-accent-hover transition-all">
              <Plus size={13}/>
            </button>
          </div>
        </div>

        {/* Indices */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-text-muted w-20 flex-shrink-0">Karşılaştır:</span>
          {Object.entries(INDEX_LABELS).map(([key, label]) => (
            <button key={key} onClick={() => toggleIndex(key)}
              className={clsx('px-2.5 py-1 text-xs rounded-lg border transition-all',
                indices.includes(key)
                  ? 'bg-teal/15 text-teal border-teal/30'
                  : 'text-text-muted border-border hover:border-border-light'
              )}>{label}</button>
          ))}
        </div>
      </div>

      {/* Chart */}
      <div className="bg-bg-2 rounded-xl p-5 border border-border min-h-[320px]">
        {isLoading ? (
          <div className="flex items-center justify-center h-72 text-text-muted text-sm animate-pulse">
            Veriler yükleniyor...
          </div>
        ) : !hasData ? (
          <div className="flex items-center justify-center h-72 text-text-muted text-sm">
            Gösterilecek veri bulunamadı
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={380}>
            <LineChart data={chartData} margin={{ left: -10, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2a2a35" vertical={false}/>
              <XAxis dataKey="date"
                tickFormatter={d => { try { return new Date(d).toLocaleDateString('tr-TR', { month:'short', day:'numeric' }) } catch { return d } }}
                tick={{ fill:'#606075', fontSize:10 }} axisLine={false} tickLine={false}
                interval="preserveStartEnd"/>
              <YAxis domain={['auto','auto']} tick={{ fill:'#606075', fontSize:10 }} axisLine={false} tickLine={false}
                tickFormatter={v => v.toFixed(0)}/>
              <ReferenceLine y={100} stroke="#36364580" strokeDasharray="4 4"/>
              <Tooltip
                contentStyle={{ background:'#1f1f26', border:'1px solid #363645', borderRadius:8, fontSize:11 }}
                formatter={(v: number, name: string) => [`${v.toFixed(2)}`, INDEX_LABELS[name] || name]}
                labelFormatter={l => { try { return new Date(l).toLocaleDateString('tr-TR') } catch { return l } }}/>
              <Legend wrapperStyle={{ fontSize:11, color:'#9898aa' }}
                formatter={v => INDEX_LABELS[v] || v}/>
              {allKeys.map((key, i) => (
                <Line key={key} type="monotone" dataKey={key}
                  stroke={COLORS[i % COLORS.length]} strokeWidth={2}
                  dot={false} connectNulls activeDot={{ r:4, strokeWidth:0 }}/>
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Stats */}
      {stats.length > 0 && hasData && (
        <div className="bg-bg-2 rounded-xl border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-text-muted">
                {['Sembol','Güncel Fiyat','Günlük %','Dönem Getirisi','Dönem Yüksek','Dönem Düşük'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stats.map((row: any) => (
                <tr key={row.key} className="border-b border-border/40 hover:bg-bg-3 transition-colors">
                  <td className="px-4 py-3 font-bold" style={{ color: row.color }}>{row.label}</td>
                  <td className="px-4 py-3 num">{row.price ? `₺${row.price.toFixed(2)}` : '--'}</td>
                  <td className={clsx('px-4 py-3 num', (row.change_pct || 0) >= 0 ? 'positive' : 'negative')}>
                    {(row.change_pct || 0) >= 0 ? '+' : ''}{row.change_pct?.toFixed(2) ?? '--'}%
                  </td>
                  <td className={clsx('px-4 py-3 num font-semibold', row.ret >= 0 ? 'positive' : 'negative')}>
                    {row.ret >= 0 ? '+' : ''}{row.ret.toFixed(2)}%
                  </td>
                  <td className="px-4 py-3 num text-green">+{row.max.toFixed(2)}%</td>
                  <td className="px-4 py-3 num text-red">{row.min.toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
