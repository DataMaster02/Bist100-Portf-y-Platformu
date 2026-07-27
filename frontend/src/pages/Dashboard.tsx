import React, { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { AreaChart, Area, ResponsiveContainer } from 'recharts'
import { Settings2, TrendingUp, TrendingDown, Star, BarChart2, DollarSign, Activity } from 'lucide-react'
import { useStore } from '@/store'
import { portfolioApi, indicesApi } from '@/utils/api'
import clsx from 'clsx'

function MiniChart({ data, positive }: { data: number[], positive: boolean }) {
  const chartData = data.map(v => ({ v }))
  return (
    <ResponsiveContainer width="100%" height={40}>
      <AreaChart data={chartData} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
        <defs>
          <linearGradient id={`mg${positive}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={positive ? '#22c55e' : '#ef4444'} stopOpacity={0.4}/>
            <stop offset="100%" stopColor={positive ? '#22c55e' : '#ef4444'} stopOpacity={0}/>
          </linearGradient>
        </defs>
        <Area type="monotone" dataKey="v" stroke={positive ? '#22c55e' : '#ef4444'} strokeWidth={1.5}
          fill={`url(#mg${positive})`} dot={false}/>
      </AreaChart>
    </ResponsiveContainer>
  )
}

function SectionHeader({ title, icon: Icon }: { title: string; icon: any }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon size={15} className="text-accent"/>
      <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
    </div>
  )
}

function StockRow({ sym, name, price, changePct, onClick }: any) {
  const pos = changePct >= 0
  return (
    <button onClick={onClick}
      className="flex items-center justify-between w-full px-3 py-2 rounded-lg hover:bg-bg-3 transition-colors text-left group">
      <div>
        <span className="text-sm font-semibold text-text-primary group-hover:text-accent transition-colors">{sym}</span>
        {name && <div className="text-xs text-text-muted truncate max-w-[120px]">{name}</div>}
      </div>
      <div className="flex items-center gap-3">
        <span className="num text-sm font-medium">{price?.toFixed(2)}</span>
        <span className={clsx('num text-xs px-2 py-0.5 rounded font-semibold min-w-[64px] text-right',
          pos ? 'bg-green/10 text-green' : 'bg-red/10 text-red'
        )}>{pos?'+':''}{changePct?.toFixed(2)}%</span>
      </div>
    </button>
  )
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { prices, watchlist, dashboardWidgets, setDashboardWidgets } = useStore()
  const [customizing, setCustomizing] = useState(false)

  const allPrices = Object.values(prices)
  const sorted    = [...allPrices].sort((a, b) => b.change_pct - a.change_pct)
  const gainers   = sorted.slice(0, 6)
  const losers    = sorted.slice(-6).reverse()

  const { data: portfolioData } = useQuery({
    queryKey: ['portfolio'],
    queryFn:  () => portfolioApi.get().then(r => r.data),
    refetchInterval: 60_000,
  })

  const { data: indicesData } = useQuery({
    queryKey: ['indices'],
    queryFn:  () => indicesApi.get().then(r => r.data.data),
    refetchInterval: 60_000,
  })

  const indices = indicesData || []
  const summary = portfolioData?.summary

  const WIDGET_DEFS = [
    { id: 'watchlist',  label: 'İzleme Listesi' },
    { id: 'topGainers', label: 'En Çok Yükselenler' },
    { id: 'topLosers',  label: 'En Çok Düşenler' },
    { id: 'portfolio',  label: 'Portföy Özeti' },
    { id: 'indices',    label: 'Endeksler & Kurlar' },
  ]

  const toggleWidget = (id: string) => {
    setDashboardWidgets(
      dashboardWidgets.includes(id)
        ? dashboardWidgets.filter(w => w !== id)
        : [...dashboardWidgets, id]
    )
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary">Ana Sayfa</h1>
          <p className="text-xs text-text-muted mt-0.5">
            {new Date().toLocaleDateString('tr-TR', { weekday:'long', day:'numeric', month:'long', year:'numeric' })}
          </p>
        </div>
        <button onClick={() => setCustomizing(!customizing)}
          className={clsx('flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all',
            customizing ? 'bg-accent text-white' : 'bg-bg-3 text-text-secondary hover:text-text-primary border border-border'
          )}>
          <Settings2 size={14}/> {customizing ? 'Kaydet' : 'Düzenle'}
        </button>
      </div>

      {customizing && (
        <div className="bg-bg-3 rounded-xl p-4 border border-border animate-slide-up">
          <p className="text-xs text-text-muted mb-3">Gösterilecek bölümleri seçin:</p>
          <div className="flex flex-wrap gap-2">
            {WIDGET_DEFS.map(w => (
              <button key={w.id} onClick={() => toggleWidget(w.id)}
                className={clsx('px-3 py-1.5 rounded-lg text-xs font-medium transition-all border',
                  dashboardWidgets.includes(w.id)
                    ? 'bg-accent/15 text-accent border-accent/30'
                    : 'bg-bg-2 text-text-muted border-border hover:border-border-light'
                )}>{w.label}</button>
            ))}
          </div>
        </div>
      )}

      {/* Portfolio summary */}
      {dashboardWidgets.includes('portfolio') && summary && summary.total_cost > 0 && (
        <div className="grid grid-cols-4 gap-3">
          {[
            { label:'Toplam Maliyet',  val:`₺${summary.total_cost?.toLocaleString('tr-TR')}`,  color:'text-text-secondary', spark: [] },
            { label:'Güncel Değer',    val:`₺${summary.total_value?.toLocaleString('tr-TR')}`, color:'text-text-primary', spark: [] },
            { label:'Kar / Zarar',     val:`${summary.total_pnl>=0?'+':''}₺${summary.total_pnl?.toLocaleString('tr-TR')}`, color:summary.total_pnl>=0?'positive':'negative', spark:[] },
            { label:'Getiri',          val:`${summary.total_pnl_pct>=0?'+':''}${summary.total_pnl_pct?.toFixed(2)}%`, color:summary.total_pnl_pct>=0?'positive':'negative', spark:[] },
          ].map(c => (
            <div key={c.label} className="bg-bg-2 rounded-xl p-4 border border-border">
              <div className="text-xs text-text-muted mb-1">{c.label}</div>
              <div className={clsx('num text-lg font-bold', c.color)}>{c.val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Indices */}
      {dashboardWidgets.includes('indices') && (
        <div>
          <SectionHeader title="Endeksler, Kurlar & Emtialar" icon={BarChart2}/>
          <div className="grid grid-cols-3 gap-3">
            {/* BIST indices */}
            {indices.filter((i:any) => i.type === 'index').map((idx:any) => (
              <div key={idx.symbol} className="bg-bg-2 rounded-xl p-3 border border-border">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-text-muted font-medium">{idx.label}</span>
                  <span className={clsx('num text-xs font-semibold', idx.change_pct>=0?'positive':'negative')}>
                    {idx.change_pct>=0?'+':''}{idx.change_pct?.toFixed(2)}%
                  </span>
                </div>
                <div className="num text-lg font-bold">{idx.price?.toLocaleString('tr-TR')}</div>
              </div>
            ))}
            {/* Currencies */}
            {indices.filter((i:any) => i.type === 'currency').map((idx:any) => (
              <div key={idx.symbol} className="bg-bg-2 rounded-xl p-3 border border-border">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-text-muted font-medium">{idx.label}</span>
                  <span className={clsx('num text-xs font-semibold', idx.change_pct>=0?'positive':'negative')}>
                    {idx.change_pct>=0?'+':''}{idx.change_pct?.toFixed(2)}%
                  </span>
                </div>
                <div className="num text-lg font-bold">₺{idx.price?.toFixed(2)}</div>
              </div>
            ))}
            {/* Commodities */}
            {indices.filter((i:any) => i.type === 'commodity').map((idx:any) => (
              <div key={idx.symbol} className="bg-bg-2 rounded-xl p-3 border border-border">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-text-muted font-medium">{idx.label}</span>
                  <span className={clsx('num text-xs font-semibold', idx.change_pct>=0?'positive':'negative')}>
                    {idx.change_pct>=0?'+':''}{idx.change_pct?.toFixed(2)}%
                  </span>
                </div>
                <div className="num text-lg font-bold">${idx.price?.toFixed(2)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3-col grid */}
      <div className="grid grid-cols-3 gap-4">
        {dashboardWidgets.includes('watchlist') && (
          <div className="bg-bg-2 rounded-xl p-4 border border-border">
            <SectionHeader title="İzleme Listesi" icon={Star}/>
            <div className="space-y-0.5">
              {watchlist.length === 0 && <p className="text-xs text-text-muted text-center py-4">Hisse eklemek için hisse detay sayfasını ziyaret edin</p>}
              {watchlist.map(sym => {
                const p = prices[sym]
                return <StockRow key={sym} sym={sym} name={p?.name} price={p?.price} changePct={p?.change_pct} onClick={() => navigate(`/stocks/${sym}`)}/>
              })}
            </div>
          </div>
        )}

        {dashboardWidgets.includes('topGainers') && (
          <div className="bg-bg-2 rounded-xl p-4 border border-border">
            <SectionHeader title="En Çok Yükselenler" icon={TrendingUp}/>
            <div className="space-y-0.5">
              {gainers.map(p => <StockRow key={p.symbol} sym={p.symbol} name={p.name} price={p.price} changePct={p.change_pct} onClick={() => navigate(`/stocks/${p.symbol}`)}/>)}
            </div>
          </div>
        )}

        {dashboardWidgets.includes('topLosers') && (
          <div className="bg-bg-2 rounded-xl p-4 border border-border">
            <SectionHeader title="En Çok Düşenler" icon={TrendingDown}/>
            <div className="space-y-0.5">
              {losers.map(p => <StockRow key={p.symbol} sym={p.symbol} name={p.name} price={p.price} changePct={p.change_pct} onClick={() => navigate(`/stocks/${p.symbol}`)}/>)}
            </div>
          </div>
        )}
      </div>

      {/* Portfolio holdings */}
      {dashboardWidgets.includes('portfolio') && portfolioData?.holdings?.length > 0 && (
        <div className="bg-bg-2 rounded-xl p-4 border border-border">
          <div className="flex items-center justify-between mb-3">
            <SectionHeader title="Portföy Pozisyonları" icon={BarChart2}/>
            <button onClick={() => navigate('/portfolio')} className="text-xs text-accent hover:underline">Tümünü Gör →</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-xs text-text-muted border-b border-border">
                {['Hisse','Adet','Maliyet','Güncel','Değer','K/Z','%'].map(h=><th key={h} className="text-left py-2 pr-4 font-medium">{h}</th>)}
              </tr></thead>
              <tbody>
                {portfolioData.holdings.slice(0,5).map((h: any) => (
                  <tr key={h.symbol} className="border-b border-border/50 hover:bg-bg-3 cursor-pointer" onClick={() => navigate(`/stocks/${h.symbol}`)}>
                    <td className="py-2.5 pr-4 font-bold text-accent">{h.symbol}</td>
                    <td className="py-2.5 pr-4 num text-text-secondary">{h.shares}</td>
                    <td className="py-2.5 pr-4 num">₺{h.avg_cost?.toFixed(2)}</td>
                    <td className="py-2.5 pr-4 num">₺{h.current_price?.toFixed(2)}</td>
                    <td className="py-2.5 pr-4 num">₺{h.value?.toLocaleString('tr-TR')}</td>
                    <td className={clsx('py-2.5 pr-4 num font-semibold', h.pnl>=0?'positive':'negative')}>{h.pnl>=0?'+':''}₺{h.pnl?.toFixed(0)}</td>
                    <td className={clsx('py-2.5 num font-semibold', h.pnl_pct>=0?'positive':'negative')}>{h.pnl_pct>=0?'+':''}{h.pnl_pct?.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
