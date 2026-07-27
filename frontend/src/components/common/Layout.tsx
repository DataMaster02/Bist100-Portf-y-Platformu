import React, { useEffect, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  LayoutDashboard, TrendingUp, Briefcase, FlaskConical,
  GitCompare, List, ChevronLeft, ChevronRight,
  RefreshCw, Wifi, WifiOff, Search, Bell, X
} from 'lucide-react'
import { useStore } from '@/store'
import { stocksApi } from '@/utils/api'
import clsx from 'clsx'

const NAV = [
  { to: '/',          icon: LayoutDashboard, label: 'Ana Sayfa'   },
  { to: '/stocks',    icon: List,            label: 'Tüm Hisseler' },
  { to: '/portfolio', icon: Briefcase,       label: 'Portföy'     },
  { to: '/lab',       icon: FlaskConical,    label: 'Hisse Lab'   },
  { to: '/compare',   icon: GitCompare,      label: 'Karşılaştır' },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const { sidebarOpen, toggleSidebar, setPrices } = useStore()
  const navigate = useNavigate()
  const searchRef = useRef<HTMLInputElement>(null)
  const [searchVal, setSearchVal] = useState('')
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [showResults, setShowResults] = useState(false)

  const { data: listData } = useQuery({
    queryKey: ['stockList'],
    queryFn:  () => stocksApi.list().then(r => r.data.symbols),
    staleTime: Infinity,
  })

  const { data, isError, dataUpdatedAt, refetch, isFetching } = useQuery({
    queryKey: ['prices'],
    queryFn:  () => stocksApi.prices().then(r => r.data.data),
    refetchInterval: 15_000,
  })

  useEffect(() => { if (data) setPrices(data) }, [data, setPrices])

  const lastUpdate = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString('tr-TR', { hour:'2-digit', minute:'2-digit', second:'2-digit' })
    : '--:--:--'

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); searchRef.current?.focus() }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  // Search with fuzzy match against symbol list
  useEffect(() => {
    if (!searchVal || !listData) { setSearchResults([]); return }
    const q = searchVal.toUpperCase()
    const results = (listData as any[]).filter(item =>
      item.symbol.startsWith(q) || item.symbol.includes(q) ||
      item.name?.toUpperCase().includes(q)
    ).slice(0, 8)
    setSearchResults(results)
    setShowResults(true)
  }, [searchVal, listData])

  const handleSelect = (symbol: string) => {
    navigate(`/stocks/${symbol}`)
    setSearchVal('')
    setShowResults(false)
  }

  const prices = useStore(s => s.prices)
  const { prices: allPrices } = useStore()
  const tickerItems = Object.values(allPrices).slice(0, 30)
  const tickerDouble = [...tickerItems, ...tickerItems]

  return (
    <div className="flex h-full overflow-hidden bg-bg">
      {/* Sidebar */}
      <aside className={clsx('flex flex-col flex-shrink-0 transition-all duration-300 bg-bg-2 border-r border-border',
        sidebarOpen ? 'w-56' : 'w-14'
      )}>
        <div className="flex items-center gap-3 px-4 py-5 border-b border-border">
          <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center flex-shrink-0">
            <TrendingUp size={14} className="text-white"/>
          </div>
          {sidebarOpen && <span className="font-semibold text-sm text-text-primary tracking-wide truncate">BIST Platform</span>}
        </div>
        <nav className="flex-1 py-4 space-y-1 px-2">
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) => clsx('flex items-center gap-3 px-2 py-2 rounded-lg text-sm transition-all',
                isActive ? 'bg-accent/15 text-accent font-medium' : 'text-text-secondary hover:text-text-primary hover:bg-bg-3'
              )}>
              <Icon size={18} className="flex-shrink-0"/>
              {sidebarOpen && <span className="truncate">{label}</span>}
            </NavLink>
          ))}
        </nav>
        <button onClick={toggleSidebar}
          className="flex items-center justify-center p-3 m-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-3 transition-all">
          {sidebarOpen ? <ChevronLeft size={16}/> : <ChevronRight size={16}/>}
        </button>
      </aside>

      {/* Main */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Topbar */}
        <header className="flex items-center gap-4 px-5 py-3 bg-bg-2 border-b border-border flex-shrink-0">
          {/* Search with autocomplete */}
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted z-10"/>
            <input ref={searchRef} type="text" placeholder="Hisse ara... (Ctrl+K)"
              value={searchVal}
              onChange={e => setSearchVal(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && searchResults.length > 0) handleSelect(searchResults[0].symbol)
                if (e.key === 'Escape') { setShowResults(false); setSearchVal('') }
              }}
              onFocus={() => searchVal && setShowResults(true)}
              className="w-full pl-9 pr-8 py-2 rounded-lg bg-bg-3 border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/60 transition-colors"
            />
            {searchVal && (
              <button onClick={() => { setSearchVal(''); setShowResults(false) }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary">
                <X size={13}/>
              </button>
            )}
            {/* Dropdown */}
            {showResults && searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-bg-2 border border-border rounded-xl shadow-xl z-50 overflow-hidden">
                {searchResults.map(item => {
                  const p = prices[item.symbol]
                  return (
                    <button key={item.symbol} onClick={() => handleSelect(item.symbol)}
                      className="flex items-center justify-between w-full px-4 py-2.5 hover:bg-bg-3 transition-colors text-left">
                      <div>
                        <span className="text-sm font-bold text-accent">{item.symbol}</span>
                        <span className="text-xs text-text-muted ml-2 truncate">{item.name}</span>
                      </div>
                      {p && <div className="text-right">
                        <div className="num text-sm font-medium">{p.price?.toFixed(2)}</div>
                        <div className={clsx('num text-xs', p.change_pct>=0?'positive':'negative')}>
                          {p.change_pct>=0?'+':''}{p.change_pct?.toFixed(2)}%
                        </div>
                      </div>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="flex-1"/>

          <div className="flex items-center gap-2 text-xs text-text-muted">
            {isError ? <WifiOff size={13} className="text-red"/> : <Wifi size={13} className={isFetching?'text-accent animate-pulse':'text-green'}/>}
            <span className="num">{lastUpdate}</span>
          </div>
          <button onClick={() => refetch()} disabled={isFetching}
            className="p-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-3 transition-all disabled:opacity-40">
            <RefreshCw size={14} className={isFetching?'animate-spin':''}/>
          </button>
          <button className="p-2 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-3 transition-all">
            <Bell size={14}/>
          </button>
        </header>

        {/* Ticker */}
        <div className="overflow-hidden bg-bg-3 border-b border-border py-1.5 flex-shrink-0">
          <div className="ticker-track flex gap-8 w-max">
            {tickerDouble.map((p, i) => (
              <span key={i} className="flex items-center gap-2 text-xs flex-shrink-0 cursor-pointer hover:opacity-80"
                onClick={() => navigate(`/stocks/${p.symbol}`)}>
                <span className="text-text-secondary font-semibold">{p.symbol}</span>
                <span className="num font-medium">{p.price?.toFixed(2)}</span>
                <span className={clsx('num', p.change_pct>=0?'positive':'negative')}>
                  {p.change_pct>=0?'+':''}{p.change_pct?.toFixed(2)}%
                </span>
              </span>
            ))}
          </div>
        </div>

        <main className="flex-1 overflow-auto p-5 animate-fade-in" onClick={() => setShowResults(false)}>
          {children}
        </main>
      </div>
    </div>
  )
}
