import { useEffect, useState, useRef } from 'react'
import { RefreshCw, Clock, CheckCircle, ChefHat, Bell } from 'lucide-react'
import { ordersApi } from '../api'
import { formatDistanceToNow } from 'date-fns'

const ITEM_STATUS_FLOW = { pending: 'preparing', preparing: 'ready', ready: 'served' }
const ITEM_STATUS_META = {
  pending:    { label: 'Pending',    color: '#f59e0b', bg: '#fef3c7' },
  preparing:  { label: 'Preparing', color: '#6366f1', bg: '#ede9fe' },
  ready:      { label: 'Ready',     color: '#10b981', bg: '#d1fae5' },
  served:     { label: 'Served',    color: '#6b7280', bg: '#f3f4f6' },
}
const ORDER_STATUS_COLOR = {
  confirmed: '#3b82f6', preparing: '#8b5cf6', ready: '#10b981', served: '#6b7280'
}

export default function Kitchen() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('active') // active | ready | all
  const [autoRefresh, setAutoRefresh] = useState(true)
  const intervalRef = useRef(null)
  const prevOrderIds = useRef(new Set())

  useEffect(() => {
    load()
    return () => clearInterval(intervalRef.current)
  }, [])

  useEffect(() => {
    clearInterval(intervalRef.current)
    if (autoRefresh) intervalRef.current = setInterval(load, 15000)
  }, [autoRefresh])

  async function load() {
    try {
      const data = await ordersApi.getActive()
      // Detect new orders for alert
      const newIds = new Set(data.map(o => o.id))
      const hasNew = [...newIds].some(id => !prevOrderIds.current.has(id))
      if (hasNew && prevOrderIds.current.size > 0) {
        playBeep()
      }
      prevOrderIds.current = newIds
      setOrders(data.filter(o => !['completed', 'cancelled'].includes(o.status)))
    } finally { setLoading(false) }
  }

  function playBeep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.frequency.value = 880; gain.gain.value = 0.3
      osc.start(); osc.stop(ctx.currentTime + 0.3)
    } catch {}
  }

  async function advanceItemStatus(itemId, currentStatus) {
    const next = ITEM_STATUS_FLOW[currentStatus]
    if (!next) return
    await ordersApi.updateItemStatus(itemId, next)
    load()
  }

  async function markOrderReady(orderId) {
    await ordersApi.updateStatus(orderId, 'ready')
    load()
  }

  async function markOrderServed(orderId) {
    await ordersApi.updateStatus(orderId, 'served')
    load()
  }

  const filtered = orders.filter(o => {
    if (filter === 'active') return ['confirmed', 'preparing'].includes(o.status)
    if (filter === 'ready') return o.status === 'ready'
    return true
  })

  const urgentCount = orders.filter(o => {
    const mins = (Date.now() - new Date(o.created_at)) / 60000
    return mins > 15 && ['confirmed', 'preparing'].includes(o.status)
  }).length

  return (
    <div className="page kds-page">
      {/* Header */}
      <div className="page-header kds-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <ChefHat size={28} color="#6366f1" />
          <div>
            <h1>Kitchen Display</h1>
            <p>{filtered.length} orders · {urgentCount > 0 ? `⚠️ ${urgentCount} urgent` : 'All on time'}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <label className="toggle-label">
            <input type="checkbox" checked={autoRefresh} onChange={e => setAutoRefresh(e.target.checked)} />
            Auto-refresh (15s)
          </label>
          <button className="btn btn-ghost" onClick={load}><RefreshCw size={14} /></button>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="kds-filters">
        {[
          { key: 'active', label: '🔥 Active', count: orders.filter(o => ['confirmed','preparing'].includes(o.status)).length },
          { key: 'ready',  label: '✅ Ready',  count: orders.filter(o => o.status === 'ready').length },
          { key: 'all',    label: '📋 All',    count: orders.length },
        ].map(f => (
          <button key={f.key} className={`kds-filter-btn ${filter === f.key ? 'active' : ''}`} onClick={() => setFilter(f.key)}>
            {f.label} <span className="kds-count">{f.count}</span>
          </button>
        ))}
      </div>

      {/* Orders grid */}
      {loading ? (
        <div className="kds-grid">{[...Array(6)].map((_, i) => <div key={i} className="skeleton kds-skel" />)}</div>
      ) : filtered.length === 0 ? (
        <div className="empty-state" style={{ marginTop: '4rem' }}>
          <ChefHat size={48} />
          <p>No orders to display</p>
        </div>
      ) : (
        <div className="kds-grid">
          {filtered.map(order => {
            const ageMs = Date.now() - new Date(order.created_at)
            const ageMins = Math.floor(ageMs / 60000)
            const isUrgent = ageMins > 15 && ['confirmed', 'preparing'].includes(order.status)

            return (
              <div key={order.id} className={`kds-card ${isUrgent ? 'urgent' : ''} ${order.status}`}>
                {/* Card header */}
                <div className="kds-card-header">
                  <div>
                    <span className="kds-order-num">{order.order_number?.slice(-6)}</span>
                    {order.table && <span className="kds-table">T-{order.table.number}</span>}
                    <span className="kds-type">{order.order_type.replace('_', ' ')}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {isUrgent && <Bell size={15} color="#ef4444" />}
                    <span className={`kds-timer ${isUrgent ? 'urgent' : ''}`}>
                      <Clock size={12} /> {ageMins}m
                    </span>
                  </div>
                </div>

                {/* Status badge */}
                <div className="kds-status-badge" style={{ background: ORDER_STATUS_COLOR[order.status] + '22', color: ORDER_STATUS_COLOR[order.status] }}>
                  {order.status.toUpperCase()}
                </div>

                {/* Items */}
                <div className="kds-items">
                  {order.items?.map(item => {
                    const meta = ITEM_STATUS_META[item.status] || ITEM_STATUS_META.pending
                    return (
                      <div key={item.id} className="kds-item" style={{ borderLeftColor: meta.color }}>
                        <div className="kds-item-main">
                          <span className="kds-qty">×{item.quantity}</span>
                          <span className="kds-item-name">{item.name}</span>
                          <button
                            className="kds-item-status"
                            style={{ background: meta.bg, color: meta.color }}
                            onClick={() => advanceItemStatus(item.id, item.status)}
                            title="Click to advance status"
                          >
                            {meta.label}
                          </button>
                        </div>
                        {item.notes && <p className="kds-item-note">📝 {item.notes}</p>}
                      </div>
                    )
                  })}
                </div>

                {/* Order notes */}
                {order.notes && (
                  <div className="kds-order-note">📋 {order.notes}</div>
                )}

                {/* Actions */}
                <div className="kds-actions">
                  {['confirmed', 'preparing'].includes(order.status) && (
                    <button className="btn btn-primary btn-sm" onClick={() => markOrderReady(order.id)}>
                      <CheckCircle size={14} /> Mark Ready
                    </button>
                  )}
                  {order.status === 'ready' && (
                    <button className="btn btn-success btn-sm" onClick={() => markOrderServed(order.id)}>
                      ✅ Mark Served
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
