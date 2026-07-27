import axios from 'axios'
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api'
export const api = axios.create({ baseURL: API_BASE, timeout: 30000 })

export const stocksApi = {
  list:       ()              => api.get('/stocks/list'),
  prices:     ()              => api.get('/stocks/prices'),
  price:      (sym: string)   => api.get(`/stocks/${sym}/price`),
  history:    (sym: string, period = '1y') => api.get(`/stocks/${sym}/history?period=${period}`),
  info:       (sym: string)   => api.get(`/stocks/${sym}/info`),
  targets:    (sym: string)   => api.get(`/stocks/${sym}/targets`),
  compare:    (sym: string, period = '1y', indices = 'XU030,XU100') =>
                api.get(`/stocks/${sym}/compare?period=${period}&indices=${indices}`),
  watchlist:  ()              => api.get('/stocks/watchlist/all'),
  addWatch:   (sym: string)   => api.post(`/stocks/watchlist/${sym}`),
  removeWatch:(sym: string)   => api.delete(`/stocks/watchlist/${sym}`),
}

export const portfolioApi = {
  get:      ()          => api.get('/portfolio/'),
  add:      (data: any) => api.post('/portfolio/add', data),
  remove:   (id: number)=> api.delete(`/portfolio/${id}`),
  simulate: (data: any) => api.post('/portfolio/simulate', data),
}

export const analysisApi = {
  lab: (sym: string, months = 12) => api.get(`/analysis/${sym}/lab?months=${months}`),
}

export const newsApi = {
  get:       (sym: string) => api.get(`/news/${sym}`),
  sentiment: (sym: string) => api.get(`/news/${sym}/sentiment`),
  kap:       (sym: string) => api.get(`/news/${sym}/kap`),
}

export const financialsApi = {
  get:     (sym: string) => api.get(`/financials/${sym}`),
  summary: (sym: string) => api.get(`/financials/${sym}/summary`),
}

export const indicesApi = {
  get: () => api.get('/indices/'),
}

export interface StockPrice {
  symbol:     string
  name?:      string
  price:      number
  change:     number
  change_pct: number
  open:       number
  high:       number
  low:        number
  volume:     number
  pe_ratio?:  number
  pb_ratio?:  number
  rsi?:       number
  high_6m?:   number
  low_6m?:    number
  tv_recommend?: number
  source?:    string
  mock?:      boolean
}

export interface PortfolioHolding {
  id:            number
  symbol:        string
  shares:        number
  avg_cost:      number
  current_price: number
  cost:          number
  value:         number
  pnl:           number
  pnl_pct:       number
  buy_date:      string
  notes:         string
}

export interface HistoryBar {
  date:   string
  open:   number
  high:   number
  low:    number
  close:  number
  volume: number
}
