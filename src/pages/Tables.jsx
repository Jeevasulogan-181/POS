import { useEffect, useState } from 'react'
import { RefreshCw, Plus, Edit2, Trash2, Users } from 'lucide-react'
import { tablesApi, ordersApi } from '../api'
import { useApp } from '../contexts/AppContext'
import Modal from '../components/shared/Modal'
import { format } from 'date-fns'

const STATUS_META = {
  available: { label: 'Available', color: '#10b981', bg: '#d1fae5' },
  occupied:  { label: 'Occupied',  color: '#ef4444', bg: '#fee2e2' },
  reserved:  { label: 'Reserved',  color: '#f59e0b', bg: '#fef3c7' },
  cleaning:  { label: 'Cleaning',  color: '#6366f1', bg: '#ede9fe' },
}

export default function Tables() {
  const { showToast } = useApp()
  const [tables, setTables] = useState([])
  const [activeOrders, setActiveOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [areaFilter, setAreaFilter] = useState('All')
  const [selected, setSelected] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const [t, o] = await Promise.all([tablesApi.getAll(), ordersApi.getActive()])
      setTables(t)
      setActiveOrders(o)
    } finally { setLoading(false) }
  }

  const areas = ['All', ...new Set(tables.map(t => t.area))]
  const filtered = tables.filter(t => areaFilter === 'All' || t.area === areaFilter)

  function getTableOrder(tableId) {
    return activeOrders.find(o => o.table_id === tableId && !['completed','cancelled'].includes(o.status))
  }

  async function handleStatusChange(id, status) {
    try { await tablesApi.updateStatus(id, status); load() }
    catch (e) { showToast(e.message, 'error') }
  }

  async function handleSave(form) {
    try {
      await tablesApi.upsert(form)
      showToast(editing ? 'Table updated' : 'Table added')
      setShowForm(false); setEditing(null); load()
    } catch (e) { showToast(e.message, 'error') }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this table?')) return
    try { await tablesApi.delete(id); load() }
    catch (e) { showToast(e.message, 'error') }
  }

  const selOrder = selected ? getTableOrder(selected.id) : null

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Table Map</h1><p>{tables.filter(t => t.status === 'occupied').length} occupied · {tables.filter(t => t.status === 'available').length} available</p></div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-ghost" onClick={load}><RefreshCw size={14} /></button>
          <button className="btn btn-primary" onClick={() => { setEditing(null); setShowForm(true) }}><Plus size={14} /> Add Table</button>
        </div>
      </div>

      {/* Legend */}
      <div className="table-legend">
        {Object.entries(STATUS_META).map(([k, v]) => (
          <span key={k} className="legend-item"><span style={{ width: 12, height: 12, borderRadius: 3, background: v.color, display: 'inline-block' }} /> {v.label}</span>
        ))}
      </div>

      {/* Area filter */}
      <div className="area-tabs">
        {areas.map(a => (
          <button key={a} className={`area-tab ${areaFilter === a ? 'active' : ''}`} onClick={() => setAreaFilter(a)}>{a}</button>
        ))}
      </div>

      {/* Table grid */}
      <div className="tables-grid">
        {loading ? [...Array(10)].map((_, i) => <div key={i} className="skeleton table-skel" />) :
          filtered.map(t => {
            const order = getTableOrder(t.id)
            const meta = STATUS_META[t.status] || STATUS_META.available
            return (
              <div
                key={t.id}
                className={`table-card ${t.status} ${selected?.id === t.id ? 'selected' : ''}`}
                style={{ borderColor: meta.color, background: meta.bg }}
                onClick={() => setSelected(selected?.id === t.id ? null : t)}
              >
                <div className="table-num" style={{ color: meta.color }}>T-{t.number}</div>
                <div className="table-area">{t.area}</div>
                <div className="table-cap"><Users size={12} /> {t.capacity}</div>
                <div className="table-status-dot" style={{ background: meta.color }} />
                {order && <div className="table-order-badge">#{order.order_number?.slice(-4)}</div>}
              </div>
            )
          })
        }
      </div>

      {/* Table detail panel */}
      {selected && (
        <div className="table-detail-panel card">
          <div className="tdp-header">
            <h3>Table {selected.number} · {selected.area}</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="icon-btn" onClick={() => { setEditing(selected); setShowForm(true) }}><Edit2 size={14} /></button>
              <button className="icon-btn danger" onClick={() => handleDelete(selected.id)}><Trash2 size={14} /></button>
              <button className="icon-btn" onClick={() => setSelected(null)}>✕</button>
            </div>
          </div>
          <div className="tdp-status">
            {Object.entries(STATUS_META).map(([k, v]) => (
              <button key={k}
                className={`status-btn ${selected.status === k ? 'active' : ''}`}
                style={selected.status === k ? { background: v.color, color: '#fff' } : {}}
                onClick={() => { handleStatusChange(selected.id, k); setSelected({ ...selected, status: k }) }}
              >{v.label}</button>
            ))}
          </div>
          {selOrder ? (
            <div className="tdp-order">
              <p><strong>{selOrder.order_number}</strong> · {selOrder.status}</p>
              <p>RM {Number(selOrder.total_amount).toFixed(2)} · {selOrder.items?.length} items</p>
              {selOrder.created_at && <p style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>Since {format(new Date(selOrder.created_at), 'HH:mm')}</p>}
            </div>
          ) : <p style={{ fontSize: '0.85rem', color: 'var(--text-2)', marginTop: '0.5rem' }}>No active order</p>}
        </div>
      )}

      <Modal open={showForm} onClose={() => { setShowForm(false); setEditing(null) }} title={editing ? 'Edit Table' : 'Add Table'} size="sm">
        <TableForm initial={editing} onSave={handleSave} onCancel={() => { setShowForm(false); setEditing(null) }} />
      </Modal>
    </div>
  )
}

function TableForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({ number: '', name: '', capacity: 4, area: 'Main', ...initial })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  return (
    <div className="form-body">
      <div className="form-row">
        <div><label>Table Number *</label><input type="number" min="1" value={form.number} onChange={e => set('number', e.target.value)} /></div>
        <div><label>Display Name</label><input value={form.name || ''} onChange={e => set('name', e.target.value)} placeholder="e.g. T-01" /></div>
      </div>
      <div className="form-row">
        <div><label>Capacity (pax)</label><input type="number" min="1" value={form.capacity} onChange={e => set('capacity', e.target.value)} /></div>
        <div><label>Area</label>
          <select value={form.area} onChange={e => set('area', e.target.value)}>
            {['Indoor','Outdoor','VIP','Bar','Private'].map(a => <option key={a}>{a}</option>)}
          </select>
        </div>
      </div>
      <div className="form-actions">
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" onClick={() => onSave(form)} disabled={!form.number}>Save</button>
      </div>
    </div>
  )
}
