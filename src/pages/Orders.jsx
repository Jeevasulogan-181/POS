import { useEffect, useState } from 'react'
import { Search, RefreshCw, Eye, XCircle, Filter } from 'lucide-react'
import { ordersApi } from '../api'
import { useApp } from '../contexts/AppContext'
import Modal from '../components/shared/Modal'
import { format, startOfDay, endOfDay, subDays } from 'date-fns'

const STATUS_META = {
  pending:    { color: '#f59e0b', bg: '#fef3c7' },
  confirmed:  { color: '#3b82f6', bg: '#dbeafe' },
  preparing:  { color: '#8b5cf6', bg: '#ede9fe' },
  ready:      { color: '#10b981', bg: '#d1fae5' },
  served:     { color: '#6b7280', bg: '#f3f4f6' },
  completed:  { color: '#10b981', bg: '#d1fae5' },
  cancelled:  { color: '#ef4444', bg: '#fee2e2' },
}

export default function Orders() {
  const { showToast } = useApp()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [dateRange, setDateRange] = useState('today')
  const [viewOrder, setViewOrder] = useState(null)
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => { load() }, [statusFilter, dateRange])

  async function load() {
    setLoading(true)
    try {
      const today = new Date()
      let from, to
      if (dateRange === 'today') { from = startOfDay(today).toISOString(); to = endOfDay(today).toISOString() }
      else if (dateRange === 'week') { from = startOfDay(subDays(today, 6)).toISOString() }
      else if (dateRange === 'month') { from = startOfDay(subDays(today, 29)).toISOString() }

      const data = await ordersApi.getAll({ from, to, status: statusFilter })
      setOrders(data)
    } finally { setLoading(false) }
  }

  async function openDetail(order) {
    setViewOrder(order)
    setDetailLoading(true)
    try {
      const d = await ordersApi.getById(order.id)
      setDetail(d)
    } finally { setDetailLoading(false) }
  }

  async function handleCancel(id) {
    if (!confirm('Cancel this order?')) return
    try {
      await ordersApi.cancel(id)
      showToast('Order cancelled')
      load()
      setViewOrder(null)
    } catch (e) { showToast(e.message, 'error') }
  }

  async function handleStatusChange(id, status) {
    try {
      await ordersApi.updateStatus(id, status)
      showToast('Status updated')
      load()
      if (viewOrder) {
        const d = await ordersApi.getById(id)
        setDetail(d)
      }
    } catch (e) { showToast(e.message, 'error') }
  }

  const filtered = orders.filter(o =>
    !search || o.order_number?.toLowerCase().includes(search.toLowerCase()) ||
    o.customer_name?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Orders</h1><p>{filtered.length} orders</p></div>
        <button className="btn btn-ghost" onClick={load}><RefreshCw size={14} /> Refresh</button>
      </div>

      {/* Filters */}
      <div className="toolbar">
        <div className="search-box" style={{ maxWidth: 260 }}>
          <Search size={15} />
          <input placeholder="Search order / customer..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {Object.keys(STATUS_META).map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
        </select>
        <select value={dateRange} onChange={e => setDateRange(e.target.value)}>
          <option value="today">Today</option>
          <option value="week">Last 7 Days</option>
          <option value="month">Last 30 Days</option>
          <option value="all">All Time</option>
        </select>
      </div>

      <div className="card table-card">
        {loading ? (
          <div className="loading-rows">{[...Array(8)].map((_, i) => <div key={i} className="skeleton row-skel" />)}</div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Order #</th><th>Table</th><th>Type</th><th>Customer</th>
                <th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Time</th><th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={10}><div className="empty-state" style={{ padding: '3rem' }}>No orders found</div></td></tr>
              )}
              {filtered.map(o => {
                const meta = STATUS_META[o.status] || STATUS_META.pending
                return (
                  <tr key={o.id}>
                    <td><code>{o.order_number}</code></td>
                    <td>{o.table ? `T-${o.table.number}` : '—'}</td>
                    <td><span className="chip">{o.order_type.replace('_', ' ')}</span></td>
                    <td>{o.customer_name || '—'}</td>
                    <td>{o.items?.length || 0}</td>
                    <td><strong>RM {Number(o.total_amount).toFixed(2)}</strong></td>
                    <td>
                      {o.payment_status === 'paid'
                        ? <span className="status-pill" style={{ background: '#d1fae5', color: '#065f46' }}>Paid · {o.payment_method}</span>
                        : <span className="status-pill" style={{ background: '#fee2e2', color: '#991b1b' }}>Unpaid</span>
                      }
                    </td>
                    <td>
                      <span className="status-pill" style={{ background: meta.bg, color: meta.color }}>{o.status}</span>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>{format(new Date(o.created_at), 'HH:mm')}</td>
                    <td>
                      <div className="row-actions">
                        <button className="icon-btn" onClick={() => openDetail(o)} title="View"><Eye size={14} /></button>
                        {!['completed','cancelled'].includes(o.status) && (
                          <button className="icon-btn danger" onClick={() => handleCancel(o.id)} title="Cancel"><XCircle size={14} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Order Detail Modal */}
      <Modal open={!!viewOrder} onClose={() => { setViewOrder(null); setDetail(null) }} title={`Order ${viewOrder?.order_number}`} size="lg">
        {detailLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>
        ) : detail ? (
          <div className="order-detail">
            <div className="od-meta">
              <div className="od-meta-grid">
                <div><span>Table</span><strong>{detail.table ? `T-${detail.table.number} (${detail.table.area})` : '—'}</strong></div>
                <div><span>Type</span><strong>{detail.order_type.replace('_', ' ')}</strong></div>
                <div><span>Customer</span><strong>{detail.customer_name || '—'}</strong></div>
                <div><span>Created</span><strong>{format(new Date(detail.created_at), 'dd/MM/yyyy HH:mm')}</strong></div>
                <div><span>Status</span>
                  <select value={detail.status} onChange={e => handleStatusChange(detail.id, e.target.value)} className="inline-select">
                    {Object.keys(STATUS_META).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div><span>Payment</span>
                  <strong style={{ color: detail.payment_status === 'paid' ? '#10b981' : '#ef4444' }}>
                    {detail.payment_status === 'paid' ? `Paid · ${detail.payment_method}` : 'Unpaid'}
                  </strong>
                </div>
              </div>
              {detail.notes && <div className="od-notes">📋 {detail.notes}</div>}
            </div>

            <table className="table od-items-table">
              <thead><tr><th>Item</th><th>Note</th><th>Qty</th><th>Price</th><th>Subtotal</th><th>Status</th></tr></thead>
              <tbody>
                {detail.items?.map(i => {
                  const meta = STATUS_META[i.status] || STATUS_META.pending
                  return (
                    <tr key={i.id}>
                      <td><strong>{i.name}</strong></td>
                      <td style={{ color: 'var(--text-2)', fontSize: '0.82rem' }}>{i.notes || '—'}</td>
                      <td>{i.quantity}</td>
                      <td>RM {Number(i.price).toFixed(2)}</td>
                      <td>RM {(i.quantity * i.price).toFixed(2)}</td>
                      <td><span className="status-pill" style={{ background: meta?.bg, color: meta?.color }}>{i.status}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            <div className="od-totals">
              <div className="od-total-row"><span>Subtotal</span><span>RM {Number(detail.subtotal).toFixed(2)}</span></div>
              {Number(detail.discount_amount) > 0 && <div className="od-total-row"><span>Discount</span><span>- RM {Number(detail.discount_amount).toFixed(2)}</span></div>}
              {Number(detail.tax_amount) > 0 && <div className="od-total-row"><span>SST 6%</span><span>RM {Number(detail.tax_amount).toFixed(2)}</span></div>}
              {Number(detail.service_charge) > 0 && <div className="od-total-row"><span>Service 10%</span><span>RM {Number(detail.service_charge).toFixed(2)}</span></div>}
              <div className="od-total-row grand"><span>TOTAL</span><span>RM {Number(detail.total_amount).toFixed(2)}</span></div>
            </div>

            {!['completed','cancelled'].includes(detail.status) && (
              <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button className="btn btn-ghost" style={{ color: '#ef4444' }} onClick={() => handleCancel(detail.id)}>Cancel Order</button>
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
