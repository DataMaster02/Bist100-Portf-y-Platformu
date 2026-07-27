import React, { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useStore } from '@/store'
import { stocksApi } from '@/utils/api'
import { Search, ArrowUpDown, TrendingUp, TrendingDown, RefreshCw } from 'lucide-react'
import clsx from 'clsx'

type SortKey = 'symbol' | 'price' | 'change_pct' | 'volume'

export default function AllStocks() {
  const { prices, setPrices } = useStore()
  const navigate = useNavigate()
  const [search, setSearch]   = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('change_pct')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [filter, setFilter]   = useState<'all' | 'up' | 'down'>('all')
  const [sector, setSector]   = useState('Tümü')

  // Tüm hisse listesi (isimli)
  const { data: listData } = useQuery({
    queryKey: ['stockList'],
    queryFn:  () => stocksApi.list().then(r => r.data.symbols),
    staleTime: Infinity,
  })

  // Fiyatlar
  const { data: priceData, isFetching, refetch } = useQuery({
    queryKey: ['prices'],
    queryFn:  () => stocksApi.prices().then(r => r.data.data),
    refetchInterval: 15_000,
  })
  useEffect(() => { if (priceData) setPrices(priceData) }, [priceData, setPrices])

  const allPrices = Object.values(prices)

  // Sektörler
  const sectors = useMemo(() => {
    if (!listData) return ['Tümü']
    const s = new Set<string>(listData.map((l: any) => l.sector).filter(Boolean))
    return ['Tümü', ...Array.from(s).sort()]
  }, [listData])

  // İsim map
  const nameMap = useMemo(() => {
    if (!listData) return {}
    return Object.fromEntries(listData.map((l: any) => [l.symbol, l.name]))
  }, [listData])

  const sectorMap = useMemo(() => {
    if (!listData) return {}
    return Object.fromEntries(listData.map((l: any) => [l.symbol, l.sector]))
  }, [listData])

  const sorted = useMemo(() => {
    let list = allPrices.filter(p => {
      const matchSearch = p.symbol.includes(search.toUpperCase()) ||
        (nameMap[p.symbol] || '').toUpperCase().includes(search.toUpperCase())
      const matchFilter = filter === 'all' || (filter === 'up' ? p.change_pct > 0 : p.change_pct < 0)
      const matchSector = sector === 'Tümü' || sectorMap[p.symbol] === sector
      return matchSearch && matchFilter && matchSector
    })
    list.sort((a, b) => {
      const av = (a as any)[sortKey] ?? 0
      const bv = (b as any)[sortKey] ?? 0
      return sortDir === 'asc' ? av - bv : bv - av
    })
    return list
  }, [allPrices, search, sortKey, sortDir, filter, sector, nameMap, sectorMap])

  const upCount   = allPrices.filter(p => p.change_pct > 0).length
  const downCount = allPrices.filter(p => p.change_pct < 0).length

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDir('desc') }
  }

  const SortBtn = ({ k, label }: { k: SortKey; label: string }) => (
    <button onClick={() => toggleSort(k)} className="flex items-center gap-1 hover:text-text-primary transition-colors">
      {label} <ArrowUpDown size={11} className={sortKey === k ? 'text-accent' : ''} />
    </button>
  )

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text-primary">Tüm BIST Hisseleri</h1>
          <p className="text-xs text-text-muted mt-0.5">{allPrices.length} hisse takip ediliyor</p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-1 text-green"><TrendingUp size={14} /> {upCount} yükselen</span>
          <span className="flex items-center gap-1 text-red"><TrendingDown size={14} /> {downCount} düşen</span>
          <button onClick={() => refetch()} className="p-1.5 rounded-lg bg-bg-3 text-text-muted hover:text-text-primary border border-border transition-all">
            <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Isı haritası */}
      <div className="flex flex-wrap gap-1 p-3 bg-bg-2 rounded-xl border border-border max-h-32 overflow-y-auto">
        {allPrices.map(p => {
          const intensity = Math.min(Math.abs(p.change_pct) / 5, 1)
          const bg = p.change_pct > 0
            ? `rgba(34,197,94,${0.1 + intensity * 0.5})`
            : p.change_pct < 0
            ? `rgba(239,68,68,${0.1 + intensity * 0.5})`
            : 'rgba(96,96,117,0.15)'
          return (
            <button
              key={p.symbol}
              onClick={() => navigate(`/stocks/${p.symbol}`)}
              style={{ background: bg }}
              title={`${p.symbol}: ₺${p.price} (${p.change_pct >= 0 ? '+' : ''}${p.change_pct?.toFixed(2)}%)`}
              className="w-14 h-8 rounded text-xs font-medium text-text-primary hover:scale-110 transition-transform flex items-center justify-center"
            >
              {p.symbol.slice(0, 5)}
            </button>
          )
        })}
      </div>

      {/* Filtreler */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Hisse veya şirket ara..."
            className="pl-9 pr-3 py-2 bg-bg-3 border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent/60 w-52 transition-colors"
          />
        </div>
        {(['all','up','down'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={clsx('px-3 py-2 rounded-lg text-xs font-medium transition-all',
              filter === f ? 'bg-accent text-white' : 'bg-bg-3 text-text-muted hover:text-text-primary border border-border'
            )}>
            {f === 'all' ? 'Tümü' : f === 'up' ? '↑ Yükselenler' : '↓ Düşenler'}
          </button>
        ))}
        <select
          value={sector}
          onChange={e => setSector(e.target.value)}
          className="px-3 py-2 bg-bg-3 border border-border rounded-lg text-xs text-text-primary focus:outline-none focus:border-accent/60 transition-colors"
        >
          {sectors.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <span className="text-xs text-text-muted ml-auto">{sorted.length} sonuç</span>
      </div>

      {/* Tablo */}
      <div className="bg-bg-2 rounded-xl border border-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-xs text-text-muted">
              <th className="text-left px-4 py-3"><SortBtn k="symbol" label="Sembol" /></th>
              <th className="text-left px-4 py-3">Şirket</th>
              <th className="text-left px-4 py-3">Sektör</th>
              <th className="text-right px-4 py-3"><SortBtn k="price" label="Fiyat (₺)" /></th>
              <th className="text-right px-4 py-3"><SortBtn k="change_pct" label="Değişim %" /></th>
              <th className="text-right px-4 py-3">Değişim ₺</th>
              <th className="text-right px-4 py-3">Açılış</th>
              <th className="text-right px-4 py-3">Yüksek</th>
              <th className="text-right px-4 py-3">Düşük</th>
              <th className="text-right px-4 py-3"><SortBtn k="volume" label="Hacim" /></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map(p => (
              <tr key={p.symbol}
                onClick={() => navigate(`/stocks/${p.symbol}`)}
                className="border-b border-border/40 hover:bg-bg-3 cursor-pointer transition-colors"
              >
                <td className="px-4 py-2.5 font-bold text-accent">{p.symbol}</td>
                <td className="px-4 py-2.5 text-xs text-text-secondary max-w-[160px] truncate">{nameMap[p.symbol] || ''}</td>
                <td className="px-4 py-2.5">
                  {sectorMap[p.symbol] && (
                    <span className="text-xs px-1.5 py-0.5 rounded bg-bg-3 border border-border text-text-muted">
                      {sectorMap[p.symbol]}
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5 num text-right font-semibold">{p.price?.toFixed(2)}</td>
                <td className="px-4 py-2.5 text-right">
                  <span className={clsx('num text-xs px-2 py-0.5 rounded font-semibold',
                    p.change_pct > 0 ? 'bg-green/10 text-green' :
                    p.change_pct < 0 ? 'bg-red/10 text-red' : 'bg-bg-3 text-text-muted'
                  )}>
                    {p.change_pct >= 0 ? '+' : ''}{p.change_pct?.toFixed(2)}%
                  </span>
                </td>
                <td className={clsx('px-4 py-2.5 num text-right text-xs', p.change >= 0 ? 'positive' : 'negative')}>
                  {p.change >= 0 ? '+' : ''}{p.change?.toFixed(2)}
                </td>
                <td className="px-4 py-2.5 num text-right text-xs text-text-secondary">{p.open?.toFixed(2)}</td>
                <td className="px-4 py-2.5 num text-right text-xs text-green">{p.high?.toFixed(2)}</td>
                <td className="px-4 py-2.5 num text-right text-xs text-red">{p.low?.toFixed(2)}</td>
                <td className="px-4 py-2.5 num text-right text-xs text-text-muted">
                  {p.volume ? (p.volume >= 1e6 ? (p.volume/1e6).toFixed(1)+'M' : p.volume.toLocaleString('tr-TR')) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {sorted.length === 0 && (
          <div className="text-center py-10 text-text-muted text-sm">Sonuç bulunamadı</div>
        )}
      </div>
    </div>
  )
}
