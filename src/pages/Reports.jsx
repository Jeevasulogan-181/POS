import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts'
import { DollarSign, ShoppingCart, TrendingUp, Percent, RefreshCw, Download } from 'lucide-react'
import { ordersApi } from '../api'
import { format, startOfDay, endOfDay, subDays, startOfMonth, eachDayOfInterval } from 'date-fns'

const COLORS = ['#6366f1','#10b981','#f59e0b','#ef4444','#3b82f6','#8b5cf6','#ec4899','#14b8a6']

export default function Reports() {
  const [range, setRange] = useState('today')
  const [stats, setStats] = useState({ revenue: 0, orders: 0, avgOrder: 0, itemsSold: 0 })
  const [dailyData, setDailyData] = useState([])
  const [paymentData, setPaymentData] = useState([])
  const [topItems, setTopItems] = useState([])
  const [hourlyData, setHourlyData] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [range])

  function getDateRange() {
    const today = new Date()
    if (range === 'today') return { from: startOfDay(today).toISOString(), to: endOfDay(today).toISOString() }
    if (range === 'week')  return { from: startOfDay(subDays(today, 6)).toISOString(), to: endOfDay(today).toISOString() }
    if (range === 'month') return { from: startOfMonth(today).toISOString(), to: endOfDay(today).toISOString() }
    return {}
  }

  async function load() {
    setLoading(true)
    try {
      const { from, to } = getDateRange()
      const sales = await ordersApi.getSalesStats({ from, to })

      // Summary stats
      const revenue = sales.reduce((s, o) => s + Number(o.total_amount), 0)
      const orders = sales.length
      const itemsSold = sales.reduce((s, o) => s + (o.items?.reduce((a, i) => a + i.quantity, 0) || 0), 0)
      setStats({ revenue, orders, avgOrder: orders ? revenue / orders : 0, itemsSold })

      // Daily breakdown
      const today = new Date()
      const days = range === 'today' ? 1 : range === 'week' ? 7 : 30
      const interval = eachDayOfInterval({ start: subDays(today, days - 1), end: today })
      const daily = interval.map(d => {
        const dayStr = format(d, 'yyyy-MM-dd')
        const dayOrders = sales.filter(o => format(new Date(o.created_at), 'yyyy-MM-dd') === dayStr)
        return {
          date: format(d, range === 'today' ? 'HH:mm' : days <= 7 ? 'EEE dd' : 'dd MMM'),
          revenue: dayOrders.reduce((s, o) => s + Number(o.total_amount), 0),
          orders: dayOrders.length,
        }
      })
      setDailyData(daily)

      // Payment method breakdown
      const pmMap = {}
      sales.forEach(o => {
        const m = o.payment_method || 'unknown'
        pmMap[m] = (pmMap[m] || 0) + Number(o.total_amount)
      })
      setPaymentData(Object.entries(pmMap).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })))

      // Hourly heatmap (today or all)
      const hourMap = Array(24).fill(0).map((_, h) => ({ hour: `${h}:00`, orders: 0, revenue: 0 }))
      sales.forEach(o => {
        const h = new Date(o.created_at).getHours()
        hourMap[h].orders++
        hourMap[h].revenue += Number(o.total_amount)
      })
      setHourlyData(hourMap.filter(h => h.orders > 0 || (h.hour >= '08:00' && h.hour <= '22:00')))

      // Top items
      const top = await ordersApi.getTopItems({ from, to, limit: 8 })
      setTopItems(top)

    } finally { setLoading(false) }
  }

  const statCards = [
    { label: 'Revenue', value: `RM ${stats.revenue.toLocaleString('en-MY', { minimumFractionDigits: 2 })}`, Icon: DollarSign, color: '#10b981', bg: '#d1fae5' },
    { label: 'Orders',  value: stats.orders, Icon: ShoppingCart, color: '#6366f1', bg: '#ede9fe' },
    { label: 'Avg Order', value: `RM ${stats.avgOrder.toFixed(2)}`, Icon: TrendingUp, color: '#f59e0b', bg: '#fef3c7' },
    { label: 'Items Sold', value: stats.itemsSold, Icon: Percent, color: '#ef4444', bg: '#fee2e2' },
  ]

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Sales Reports</h1><p>Analytics & insights</p></div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <div className="date-range-tabs">
            {[['today','Today'],['week','7 Days'],['month','This Month']].map(([k, l]) => (
              <button key={k} className={`range-tab ${range === k ? 'active' : ''}`} onClick={() => setRange(k)}>{l}</button>
            ))}
          </div>
          <button className="btn btn-ghost" onClick={load}><RefreshCw size={14} /></button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="stats-grid four">
        {statCards.map(c => (
          <div key={c.label} className="stat-card">
            <div className="stat-icon" style={{ background: c.bg }}><c.Icon size={21} color={c.color} /></div>
            <div>
              <p className="stat-label">{c.label}</p>
              <p className="stat-value">{loading ? '—' : c.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Revenue Chart */}
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="card-header"><h3>Revenue Over Time</h3></div>
        <ResponsiveContainer width="100%" height={230}>
          <BarChart data={dailyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `RM ${v}`} />
            <Tooltip formatter={v => [`RM ${Number(v).toFixed(2)}`, 'Revenue']} />
            <Bar dataKey="revenue" fill="#6366f1" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="reports-grid">
        {/* Top Items */}
        <div className="card">
          <div className="card-header"><h3>🏆 Top Selling Items</h3></div>
          {loading ? <div className="loading-rows">{[...Array(5)].map((_, i) => <div key={i} className="skeleton row-skel" />)}</div> : (
            <div className="top-items-list">
              {topItems.length === 0 && <p className="empty">No data yet</p>}
              {topItems.map((item, i) => (
                <div key={item.name} className="top-item-row">
                  <span className="rank">{i + 1}</span>
                  <div className="top-item-info">
                    <span>{item.name}</span>
                    <div className="top-item-bar-wrap">
                      <div className="top-item-bar" style={{ width: `${topItems[0] ? (item.qty / topItems[0].qty) * 100 : 0}%`, background: COLORS[i % COLORS.length] }} />
                    </div>
                  </div>
                  <div className="top-item-nums">
                    <span className="qty-badge">{item.qty} sold</span>
                    <span className="rev-badge">RM {item.revenue.toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Payment Method Pie */}
        <div className="card">
          <div className="card-header"><h3>💳 Payment Methods</h3></div>
          {paymentData.length === 0 ? <p className="empty">No data</p> : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={paymentData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                    {paymentData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={v => [`RM ${Number(v).toFixed(2)}`, 'Revenue']} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pay-legend">
                {paymentData.map((p, i) => (
                  <div key={p.name} className="pay-legend-item">
                    <span style={{ width: 10, height: 10, borderRadius: 2, background: COLORS[i % COLORS.length], display: 'inline-block' }} />
                    <span>{p.name}</span>
                    <strong>RM {p.value.toFixed(2)}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Orders vs Revenue line chart */}
      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-header"><h3>Orders Count Over Time</h3></div>
        <ResponsiveContainer width="100%" height={180}>
          <LineChart data={dailyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Line type="monotone" dataKey="orders" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} name="Orders" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
