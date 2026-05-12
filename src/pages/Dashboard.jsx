import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingCart, DollarSign, TrendingUp, Users, Clock, ArrowRight, RefreshCw } from 'lucide-react'
import { ordersApi } from '../api'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts'
import { format, startOfDay, endOfDay, subDays } from 'date-fns'

export default function Dashboard() {
  const [stats, setStats] = useState({ revenue: 0, orders: 0, avgOrder: 0, activeOrders: 0 })
  const [recentOrders, setRecentOrders] = useState([])
  const [chartData, setChartData] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const today = new Date()
      const [salesData, active, recent] = await Promise.all([
        ordersApi.getSalesStats({ from: startOfDay(subDays(today, 6)).toISOString(), to: endOfDay(today).toISOString() }),
        ordersApi.getActive(),
        ordersApi.getAll({ from: startOfDay(today).toISOString(), to: endOfDay(today).toISOString() })
      ])

      // Today's stats
      const todaySales = salesData.filter(o => new Date(o.created_at) >= startOfDay(today))
      const revenue = todaySales.reduce((s, o) => s + Number(o.total_amount), 0)
      const orders = todaySales.length
      setStats({ revenue, orders, avgOrder: orders ? revenue / orders : 0, activeOrders: active.length })
      setRecentOrders(recent.slice(0, 8))

      // 7-day chart
      const days = []
      for (let i = 6; i >= 0; i--) {
        const d = subDays(today, i)
        const dayStr = format(d, 'EEE')
        const dayOrders = salesData.filter(o => format(new Date(o.created_at), 'yyyy-MM-dd') === format(d, 'yyyy-MM-dd'))
        days.push({ day: dayStr, revenue: dayOrders.reduce((s, o) => s + Number(o.total_amount), 0), orders: dayOrders.length })
      }
      setChartData(days)
    } finally { setLoading(false) }
  }

  const STATUS_COLOR = { pending: '#f59e0b', confirmed: '#3b82f6', preparing: '#8b5cf6', ready: '#10b981', served: '#6b7280', completed: '#10b981', cancelled: '#ef4444' }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>{format(new Date(), 'EEEE, d MMMM yyyy')}</p>
        </div>
        <button className="btn btn-ghost" onClick={load}><RefreshCw size={15} /> Refresh</button>
      </div>

      <div className="stats-grid four">
        {[
          { label: "Today's Revenue", value: `RM ${stats.revenue.toFixed(2)}`, Icon: DollarSign, color: '#10b981', bg: '#d1fae5' },
          { label: "Today's Orders", value: stats.orders, Icon: ShoppingCart, color: '#6366f1', bg: '#ede9fe' },
          { label: 'Avg Order Value', value: `RM ${stats.avgOrder.toFixed(2)}`, Icon: TrendingUp, color: '#f59e0b', bg: '#fef3c7' },
          { label: 'Active Orders', value: stats.activeOrders, Icon: Clock, color: '#ef4444', bg: '#fee2e2' },
        ].map(c => (
          <div key={c.label} className="stat-card">
            <div className="stat-icon" style={{ background: c.bg }}><c.Icon size={21} color={c.color} /></div>
            <div>
              <p className="stat-label">{c.label}</p>
              <p className="stat-value">{loading ? '—' : c.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="dash-grid">
        <div className="card">
          <div className="card-header"><h3>Revenue (7 Days)</h3></div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={v => `RM ${v}`} />
              <Tooltip formatter={v => [`RM ${v.toFixed(2)}`, 'Revenue']} />
              <Bar dataKey="revenue" fill="#6366f1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-header"><h3>Orders (7 Days)</h3></div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="orders" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <div className="card-header">
          <h3>Today's Orders</h3>
          <Link to="/orders" className="link">View all <ArrowRight size={13} /></Link>
        </div>
        {loading ? <div className="loading-rows">{[...Array(5)].map((_, i) => <div key={i} className="skeleton row-skel" />)}</div> : (
          <table className="table">
            <thead><tr><th>Order #</th><th>Table</th><th>Type</th><th>Items</th><th>Total</th><th>Status</th><th>Time</th></tr></thead>
            <tbody>
              {recentOrders.length === 0 && <tr><td colSpan={7}><div className="empty-state" style={{ padding: '2rem' }}>No orders today yet</div></td></tr>}
              {recentOrders.map(o => (
                <tr key={o.id}>
                  <td><code>{o.order_number}</code></td>
                  <td>{o.table ? `T-${o.table.number}` : '—'}</td>
                  <td><span className="chip">{o.order_type.replace('_', ' ')}</span></td>
                  <td>{o.items?.length || 0} items</td>
                  <td><strong>RM {Number(o.total_amount).toFixed(2)}</strong></td>
                  <td><span className="status-pill" style={{ background: STATUS_COLOR[o.status] + '22', color: STATUS_COLOR[o.status] }}>{o.status}</span></td>
                  <td>{format(new Date(o.created_at), 'HH:mm')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
