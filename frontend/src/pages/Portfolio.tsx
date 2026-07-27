import React, { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  PieChart, Pie, Cell, Tooltip as ReTooltip, ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Legend,
  RadialBarChart, RadialBar
} from 'recharts'
import { Plus, Trash2, TrendingUp, Calculator, Edit2, BarChart2 } from 'lucide-react'
import { portfolioApi, type PortfolioHolding } from '@/utils/api'
import clsx from 'clsx'
import toast from 'react-hot-toast'

const COLORS = ['#6366f1','#22c55e','#f59e0b','#ef4444','#14b8a6','#ec4899','#8b5cf6','#f97316','#06b6d4','#a3e635']

// ── Dairesel grafik tooltip ───────────────────────────────────────────────────
function PieTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0]
  return (
    <div className="bg-bg-4 border border-border rounded-xl p-3 text-xs shadow-xl">
      <div className="font-bold text-text-primary mb-1">{d.name}</div>
      <div className="flex justify-between gap-4">
        <span className="text-text-muted">Değer</span>
        <span className="num font-semibold">₺{d.value?.toLocaleString('tr-TR')}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-text-muted">Pay</span>
        <span className="num">{d.payload?.share?.toFixed(1)}%</span>
      </div>
    </div>
  )
}

// ── Özel etiket ───────────────────────────────────────────────────────────────
function PieLabel({ cx, cy, midAngle, outerRadius, name, share }: any) {
  if (share < 5) return null
  const RADIAN = Math.PI / 180
  const r = outerRadius + 24
  const x = cx + r * Math.cos(-midAngle * RADIAN)
  const y = cy + r * Math.sin(-midAngle * RADIAN)
  return (
    <text x={x} y={y} fill="#9898aa" textAnchor={x > cx ? 'start' : 'end'} fontSize={11}>
      {name} {share?.toFixed(1)}%
    </text>
  )
}

export default function Portfolio() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [showAdd, setShowAdd]     = useState(false)
  const [simSym, setSimSym]       = useState('')
  const [simData, setSimData]     = useState<any>(null)
  const [simMonths, setSimMonths] = useState(12)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [chartView, setChartView] = useState<'value' | 'pnl'>('value')

  const { data, isLoading } = useQuery({
    queryKey: ['portfolio'],
    queryFn:  () => portfolioApi.get().then(r => r.data),
    refetchInterval: 60_000,
  })

  const holdings: PortfolioHolding[] = data?.holdings || []
  const summary = data?.summary

  const removeMut = useMutation({
    mutationFn: (id: number) => portfolioApi.remove(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['portfolio'] }); toast.success('Pozisyon silindi') },
  })

  const simMut = useMutation({
    mutationFn: (payload: any) => portfolioApi.simulate(payload).then(r => r.data),
    onSuccess: (d) => setSimData(d),
  })

  const runSim = (h: PortfolioHolding) => {
    setSimSym(h.symbol)
    simMut.mutate({ symbol: h.symbol, shares: h.shares, avg_cost: h.avg_cost, months: simMonths })
  }

  // Pie chart data
  const totalValue = holdings.reduce((s, h) => s + h.value, 0)
  const pieData = holdings.map((h, i) => ({
    name:  h.symbol,
    value: Math.round(h.value),
    share: totalValue ? h.value / totalValue * 100 : 0,
    pnl:   h.pnl,
    pnl_pct: h.pnl_pct,
    color: COLORS[i % COLORS.length],
  }))

  // PnL radial data
  const pnlData = holdings.map((h, i) => ({
    name:  h.symbol,
    value: Math.abs(h.pnl_pct),
    fill:  h.pnl >= 0 ? COLORS[i % COLORS.length] : '#ef4444',
    pnl_pct: h.pnl_pct,
  }))

  // Simulation chart
  const chartData = simData
    ? simData.scenarios.bull.monthly.map((b: any, i: number) => ({
        month: `${i + 1}. Ay`,
        bull: b.value,
        base: simData.scenarios.base.monthly[i]?.value,
        bear: simData.scenarios.bear.monthly[i]?.value,
      }))
    : []

  return (
    <div className="space-y-5 max-w-7xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary">Portföy</h1>
          <p className="text-xs text-text-muted mt-0.5">Pozisyon takibi ve kazanç simülasyonu</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-2 px-4 py-2 bg-accent text-white rounded-xl text-sm hover:bg-accent-hover transition-all shadow-lg shadow-accent/20">
          <Plus size={15}/> Hisse Ekle
        </button>
      </div>

      {/* Add form */}
      {showAdd && (
        <AddForm
          onClose={() => setShowAdd(false)}
          onAdded={() => { setShowAdd(false); qc.invalidateQueries({ queryKey: ['portfolio'] }) }}
        />
      )}

      {isLoading && <div className="text-center py-16 text-text-muted text-sm animate-pulse">Yükleniyor...</div>}

      {!isLoading && holdings.length === 0 && (
        <div className="text-center py-20 bg-bg-2 rounded-2xl border border-border">
          <TrendingUp size={40} className="text-text-muted mx-auto mb-4"/>
          <p className="text-text-primary font-medium mb-1">Portföyünüz boş</p>
          <p className="text-text-muted text-sm">Hisse ekleyerek başlayın</p>
        </div>
      )}

      {holdings.length > 0 && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Toplam Maliyet',  val: `₺${summary?.total_cost?.toLocaleString('tr-TR')}`,    color: 'text-text-secondary' },
              { label: 'Güncel Değer',    val: `₺${summary?.total_value?.toLocaleString('tr-TR')}`,   color: 'text-text-primary' },
              { label: 'Kar / Zarar',     val: `${summary?.total_pnl >= 0 ? '+' : ''}₺${summary?.total_pnl?.toLocaleString('tr-TR')}`, color: summary?.total_pnl >= 0 ? 'positive' : 'negative' },
              { label: 'Toplam Getiri',   val: `${summary?.total_pnl_pct >= 0 ? '+' : ''}${summary?.total_pnl_pct?.toFixed(2)}%`, color: summary?.total_pnl_pct >= 0 ? 'positive' : 'negative' },
            ].map(c => (
              <div key={c.label} className="bg-bg-2 rounded-xl p-4 border border-border">
                <div className="text-xs text-text-muted mb-1">{c.label}</div>
                <div className={clsx('num text-xl font-bold', c.color)}>{c.val}</div>
              </div>
            ))}
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-2 gap-4">
            {/* Pie chart — dağılım */}
            <div className="bg-bg-2 rounded-2xl p-5 border border-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
                  <BarChart2 size={14} className="text-accent"/> Portföy Dağılımı
                </h3>
                <div className="flex gap-1">
                  {(['value','pnl'] as const).map(v => (
                    <button key={v} onClick={() => setChartView(v)}
                      className={clsx('px-2 py-1 text-xs rounded-lg transition-all',
                        chartView === v ? 'bg-accent text-white' : 'text-text-muted hover:bg-bg-3'
                      )}>
                      {v === 'value' ? 'Değer' : 'K/Z'}
                    </button>
                  ))}
                </div>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%" cy="50%"
                    innerRadius={65}
                    outerRadius={100}
                    paddingAngle={3}
                    dataKey={chartView === 'value' ? 'value' : 'pnl'}
                    onMouseEnter={(_, i) => setActiveIndex(i)}
                    onMouseLeave={() => setActiveIndex(null)}
                    labelLine={false}
                    label={PieLabel}
                  >
                    {pieData.map((entry, i) => (
                      <Cell
                        key={entry.name}
                        fill={entry.color}
                        opacity={activeIndex === null || activeIndex === i ? 1 : 0.4}
                        stroke="transparent"
                      />
                    ))}
                  </Pie>
                  {/* Center text */}
                  <text x="50%" y="46%" textAnchor="middle" fill="#e8e8f0" fontSize={18} fontWeight={700}>
                    ₺{(summary?.total_value / 1000).toFixed(0)}K
                  </text>
                  <text x="50%" y="56%" textAnchor="middle" fill="#9898aa" fontSize={11}>
                    Toplam Değer
                  </text>
                  <ReTooltip content={<PieTooltip/>}/>
                </PieChart>
              </ResponsiveContainer>

              {/* Legend */}
              <div className="grid grid-cols-2 gap-1.5 mt-2">
                {pieData.map((d, i) => (
                  <div key={d.name}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-bg-3 cursor-pointer transition-colors"
                    onClick={() => navigate(`/stocks/${d.name}`)}
                    onMouseEnter={() => setActiveIndex(i)}
                    onMouseLeave={() => setActiveIndex(null)}
                  >
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: d.color }}/>
                    <span className="text-xs font-semibold text-text-primary">{d.name}</span>
                    <span className={clsx('text-xs ml-auto num', d.pnl >= 0 ? 'positive' : 'negative')}>
                      {d.pnl >= 0 ? '+' : ''}{d.pnl_pct?.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* K/Z radial */}
            <div className="bg-bg-2 rounded-2xl p-5 border border-border">
              <h3 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-4">
                <TrendingUp size={14} className="text-accent"/> K/Z Dağılımı
              </h3>
              <ResponsiveContainer width="100%" height={260}>
                <RadialBarChart
                  cx="50%" cy="50%"
                  innerRadius={20} outerRadius={110}
                  data={pnlData}
                  startAngle={90} endAngle={-270}
                >
                  <RadialBar
                    dataKey="value"
                    cornerRadius={6}
                    background={{ fill: '#1f1f26' }}
                    label={{ position: 'insideStart', fill: '#9898aa', fontSize: 10 }}
                  />
                  <ReTooltip
                    contentStyle={{ background: '#1f1f26', border: '1px solid #363645', borderRadius: 8, fontSize: 11 }}
                    formatter={(v: number, n: string, p: any) => [
                      `${p.payload.pnl_pct >= 0 ? '+' : ''}${p.payload.pnl_pct?.toFixed(2)}%`,
                      p.payload.name
                    ]}
                  />
                </RadialBarChart>
              </ResponsiveContainer>

              {/* Holdings list */}
              <div className="space-y-1.5 mt-1">
                {holdings.map((h, i) => (
                  <div key={h.symbol}
                    className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-bg-3 cursor-pointer transition-colors"
                    onClick={() => navigate(`/stocks/${h.symbol}`)}
                  >
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }}/>
                    <span className="text-xs font-bold text-accent w-14">{h.symbol}</span>
                    <div className="flex-1 h-1.5 bg-bg-3 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(Math.abs(h.pnl_pct), 100)}%`,
                          background: h.pnl >= 0 ? COLORS[i % COLORS.length] : '#ef4444'
                        }}
                      />
                    </div>
                    <span className={clsx('num text-xs font-semibold w-16 text-right', h.pnl >= 0 ? 'positive' : 'negative')}>
                      {h.pnl >= 0 ? '+' : ''}{h.pnl_pct?.toFixed(2)}%
                    </span>
                    <span className={clsx('num text-xs w-20 text-right', h.pnl >= 0 ? 'positive' : 'negative')}>
                      {h.pnl >= 0 ? '+' : ''}₺{h.pnl?.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Simulation period */}
          <div className="flex items-center gap-3 bg-bg-2 p-3 rounded-xl border border-border">
            <Calculator size={14} className="text-accent"/>
            <span className="text-sm text-text-secondary">Simülasyon süresi:</span>
            {[3, 6, 12, 24, 36].map(m => (
              <button key={m} onClick={() => setSimMonths(m)}
                className={clsx('px-3 py-1 text-xs rounded-lg transition-all',
                  simMonths === m ? 'bg-accent text-white' : 'text-text-muted hover:bg-bg-3'
                )}>{m} Ay</button>
            ))}
            {simSym && <span className="ml-auto text-xs text-text-muted">Seçili: <strong className="text-accent">{simSym}</strong></span>}
          </div>

          {/* Holdings table */}
          <div className="bg-bg-2 rounded-2xl border border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-text-muted">
                  {['Hisse','Adet','Ort. Maliyet','Güncel Fiyat','Toplam Maliyet','Güncel Değer','K/Z (₺)','K/Z (%)','Alış Tarihi','İşlem'].map(h => (
                    <th key={h} className="text-left px-4 py-3 font-medium whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {holdings.map((h: any) => (
                  <tr key={h.id}
                    className="border-b border-border/40 hover:bg-bg-3 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <button onClick={() => navigate(`/stocks/${h.symbol}`)}
                        className="font-bold text-accent hover:underline">{h.symbol}</button>
                    </td>
                    <td className="px-4 py-3 num text-text-secondary">{h.shares}</td>
                    <td className="px-4 py-3 num">₺{h.avg_cost?.toFixed(2)}</td>
                    <td className="px-4 py-3 num">₺{h.current_price?.toFixed(2)}</td>
                    <td className="px-4 py-3 num">₺{h.cost?.toLocaleString('tr-TR')}</td>
                    <td className="px-4 py-3 num">₺{h.value?.toLocaleString('tr-TR')}</td>
                    <td className={clsx('px-4 py-3 num font-semibold', h.pnl >= 0 ? 'positive' : 'negative')}>
                      {h.pnl >= 0 ? '+' : ''}₺{h.pnl?.toFixed(2)}
                    </td>
                    <td className={clsx('px-4 py-3 num font-semibold', h.pnl_pct >= 0 ? 'positive' : 'negative')}>
                      {h.pnl_pct >= 0 ? '+' : ''}{h.pnl_pct?.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3 num text-xs text-text-muted">{h.buy_date}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => runSim(h)}
                          className="p-1.5 rounded-lg bg-accent/10 text-accent hover:bg-accent/20 transition-all" title="Simüle Et">
                          <Calculator size={13}/>
                        </button>
                        <button onClick={() => removeMut.mutate(h.id)}
                          className="p-1.5 rounded-lg bg-red/10 text-red hover:bg-red/20 transition-all" title="Sil">
                          <Trash2 size={13}/>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Simulation result */}
          {simData && (
            <div className="bg-bg-2 rounded-2xl p-5 border border-border animate-slide-up">
              <h3 className="text-sm font-semibold mb-1 text-text-primary">
                {simSym} — {simMonths} Aylık Kazanç Simülasyonu
              </h3>
              <p className="text-xs text-text-muted mb-4">
                Yatırım: ₺{simData.total_cost?.toLocaleString('tr-TR')} · Güncel: ₺{simData.current_value?.toLocaleString('tr-TR')} ·
                <span className={simData.current_pnl >= 0 ? ' positive' : ' negative'}>
                  {simData.current_pnl >= 0 ? ' +' : ' '}₺{simData.current_pnl?.toFixed(2)} ({simData.current_pnl_pct?.toFixed(2)}%)
                </span>
              </p>

              <div className="grid grid-cols-3 gap-3 mb-5">
                {(['bull','base','bear'] as const).map(sc => {
                  const s = simData.scenarios[sc]
                  const pos = s.final.pnl >= 0
                  return (
                    <div key={sc} className={clsx('p-4 rounded-xl border',
                      sc === 'bull' ? 'bg-green/5 border-green/20' :
                      sc === 'bear' ? 'bg-red/5 border-red/20' : 'bg-accent/5 border-accent/20'
                    )}>
                      <div className="text-xs text-text-muted mb-1">{s.label}</div>
                      <div className="num text-lg font-bold">₺{s.final.value?.toLocaleString('tr-TR')}</div>
                      <div className={clsx('num text-sm font-semibold mt-0.5', pos ? 'positive' : 'negative')}>
                        {pos ? '+' : ''}₺{s.final.pnl?.toFixed(2)} ({pos ? '+' : ''}{s.final.pnl_pct?.toFixed(2)}%)
                      </div>
                    </div>
                  )
                })}
              </div>

              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2a2a35" vertical={false}/>
                  <XAxis dataKey="month" tick={{ fill:'#606075', fontSize:10 }} axisLine={false} tickLine={false} interval={Math.floor(simMonths/6)}/>
                  <YAxis tick={{ fill:'#606075', fontSize:10 }} axisLine={false} tickLine={false} tickFormatter={v=>'₺'+v.toFixed(0)}/>
                  <ReTooltip contentStyle={{background:'#1f1f26',border:'1px solid #363645',borderRadius:8,fontSize:12}} formatter={(v:number)=>['₺'+v.toLocaleString('tr-TR'),'']}/>
                  <Legend wrapperStyle={{fontSize:11,color:'#9898aa'}}/>
                  <Line type="monotone" dataKey="bull" stroke="#22c55e" strokeWidth={2} dot={false} name="Boğa"/>
                  <Line type="monotone" dataKey="base" stroke="#6366f1" strokeWidth={2} dot={false} name="Baz"/>
                  <Line type="monotone" dataKey="bear" stroke="#ef4444" strokeWidth={2} dot={false} name="Ayı" strokeDasharray="4 4"/>
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// ── Add Form ───────────────────────────────────────────────────────────────────
function AddForm({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const [form, setForm] = useState({
    symbol: '', shares: '', avg_cost: '',
    buy_date: new Date().toISOString().split('T')[0], notes: ''
  })

  const addMut = useMutation({
    mutationFn: (data: any) => portfolioApi.add(data),
    onSuccess: () => { toast.success('Hisse portföye eklendi'); onAdded() },
    onError:   () => toast.error('Ekleme başarısız'),
  })

  const handle = (e: React.FormEvent) => {
    e.preventDefault()
    addMut.mutate({
      ...form,
      symbol:   form.symbol.toUpperCase(),
      shares:   parseFloat(form.shares),
      avg_cost: parseFloat(form.avg_cost),
    })
  }

  const inp = "w-full px-3 py-2.5 bg-bg-3 border border-border rounded-xl text-sm text-text-primary focus:outline-none focus:border-accent/60 transition-colors"

  return (
    <form onSubmit={handle} className="bg-bg-2 rounded-2xl p-5 border border-accent/20 animate-slide-up">
      <h3 className="text-sm font-semibold mb-4 text-text-primary">Yeni Pozisyon Ekle</h3>
      <div className="grid grid-cols-5 gap-3">
        <div>
          <label className="text-xs text-text-muted mb-1.5 block">Sembol</label>
          <input className={inp} placeholder="THYAO" value={form.symbol}
            onChange={e => setForm(f => ({ ...f, symbol: e.target.value.toUpperCase() }))} required/>
        </div>
        <div>
          <label className="text-xs text-text-muted mb-1.5 block">Adet</label>
          <input className={inp} type="number" step="0.01" placeholder="100" value={form.shares}
            onChange={e => setForm(f => ({ ...f, shares: e.target.value }))} required/>
        </div>
        <div>
          <label className="text-xs text-text-muted mb-1.5 block">Ort. Maliyet (₺)</label>
          <input className={inp} type="number" step="0.01" placeholder="250.00" value={form.avg_cost}
            onChange={e => setForm(f => ({ ...f, avg_cost: e.target.value }))} required/>
        </div>
        <div>
          <label className="text-xs text-text-muted mb-1.5 block">Alış Tarihi</label>
          <input className={inp} type="date" value={form.buy_date}
            onChange={e => setForm(f => ({ ...f, buy_date: e.target.value }))} required/>
        </div>
        <div>
          <label className="text-xs text-text-muted mb-1.5 block">Not</label>
          <input className={inp} placeholder="Opsiyonel" value={form.notes}
            onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}/>
        </div>
      </div>
      <div className="flex gap-2 mt-4">
        <button type="submit" disabled={addMut.isPending}
          className="px-5 py-2.5 bg-accent text-white rounded-xl text-sm hover:bg-accent-hover disabled:opacity-50 transition-all font-medium">
          {addMut.isPending ? 'Ekleniyor...' : 'Ekle'}
        </button>
        <button type="button" onClick={onClose}
          className="px-5 py-2.5 bg-bg-3 text-text-muted rounded-xl text-sm hover:text-text-primary transition-all">
          İptal
        </button>
      </div>
    </form>
  )
}
