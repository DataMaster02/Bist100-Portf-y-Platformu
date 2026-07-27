import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import '@/styles/globals.css'

import Layout from '@/components/common/Layout'
import Dashboard    from '@/pages/Dashboard'
import StockDetail  from '@/pages/StockDetail'
import Portfolio    from '@/pages/Portfolio'
import HisseLab     from '@/pages/HisseLab'
import AllStocks    from '@/pages/AllStocks'
import Compare      from '@/pages/Compare'

const qc = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/"           element={<Dashboard />} />
            <Route path="/stocks"     element={<AllStocks />} />
            <Route path="/stocks/:symbol" element={<StockDetail />} />
            <Route path="/portfolio"  element={<Portfolio />} />
            <Route path="/lab"        element={<HisseLab />} />
            <Route path="/compare"    element={<Compare />} />
            <Route path="*"           element={<Navigate to="/" />} />
          </Routes>
        </Layout>
      </BrowserRouter>
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: { background: '#1f1f26', color: '#e8e8f0', border: '1px solid #363645' },
        }}
      />
    </QueryClientProvider>
  </React.StrictMode>
)
