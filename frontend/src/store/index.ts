import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { StockPrice, PortfolioHolding } from '@/utils/api'

interface AppStore {
  prices:        Record<string, StockPrice>
  setPrices:     (prices: StockPrice[]) => void
  watchlist:     string[]
  addWatch:      (sym: string) => void
  removeWatch:   (sym: string) => void
  portfolio:     PortfolioHolding[]
  setPortfolio:  (h: PortfolioHolding[]) => void
  selectedSymbol:    string
  setSelectedSymbol: (s: string) => void
  sidebarOpen:       boolean
  toggleSidebar:     () => void
  dashboardWidgets: string[]
  setDashboardWidgets: (w: string[]) => void
  currency: 'TRY' | 'USD'
  setCurrency: (c: 'TRY' | 'USD') => void
}

export const useStore = create<AppStore>()(
  persist(
    (set) => ({
      prices: {},
      // Eski fiyatları koru, sadece yenilerini üstüne yaz (boş ekran olmaz)
      setPrices: (list) =>
        set({ prices: Object.fromEntries(list.map((p) => [p.symbol, p])) }),

      watchlist: ['THYAO', 'SISE', 'EREGL', 'GARAN', 'KCHOL'],
      addWatch:    (sym) => set((s) => ({ watchlist: [...new Set([...s.watchlist, sym])] })),
      removeWatch: (sym) => set((s) => ({ watchlist: s.watchlist.filter((x) => x !== sym) })),

      portfolio:    [],
      setPortfolio: (h) => set({ portfolio: h }),

      selectedSymbol:    'THYAO',
      setSelectedSymbol: (sym) => set({ selectedSymbol: sym }),
      sidebarOpen:       true,
      toggleSidebar:     () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),

      dashboardWidgets: ['watchlist', 'topGainers', 'topLosers', 'portfolio', 'news', 'indices'],
      setDashboardWidgets: (w) => set({ dashboardWidgets: w }),

      currency: 'TRY',
      setCurrency: (c) => set({ currency: c }),
    }),
    {
      name: 'bist-platform-store',
      partialize: (s) => ({
        watchlist: s.watchlist,
        dashboardWidgets: s.dashboardWidgets,
        currency: s.currency,
        prices: s.prices, // fiyatları da cache'le
      }),
    }
  )
)
