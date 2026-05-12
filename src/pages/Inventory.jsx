import { useEffect, useState } from 'react'
import { Plus, Edit2, Trash2, Package, AlertTriangle, RefreshCw } from 'lucide-react'
import { inventoryApi } from '../api'
import { useApp } from '../contexts/AppContext'
import Modal from '../components/shared/Modal'

function InventoryForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState({ name: '', unit: 'pcs', quantity: 0, min_quantity: 5, cost_per_unit: 0, ...initial })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  return (
    <div className="form-body">
      <label>Item Name *</label>
      <input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Coffee Beans" />
      <div className="form-row">
        <div>
          <label>Unit</label>
          <select value={form.unit} onChange={e => set('unit', e.target.value)}>
            {['pcs','kg','g','l','ml','box','bag','bottle','can','roll'].map(u => <option key={u}>{u}</option>)}
          </select>
        </div>
        <div>
          <label>Cost / Unit (RM)</label>
          <input type="number" min="0" step="0.01" value={form.cost_per_unit} onChange={e => set('cost_per_unit', e.target.value)} />
        </div>
      </div>
      <div className="form-row">
        <div>
          <label>Current Qty</label>
          <input type="number" min="0" step="0.001" value={form.quantity} onChange={e => set('quantity', e.target.value)} />
        </div>
        <div>
          <label>Min Qty (Alert)</label>
          <input type="number" min="0" step="0.001" value={form.min_quantity} onChange={e => set('min_quantity', e.target.value)} />
        </div>
      </div>
      <div className="form-actions">
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" onClick={() => onSave(form)} disabled={!form.name}>Save</button>
      </div>
    </div>
  )
}

function AdjustForm({ item, onSave, onCancel }) {
  const [delta, setDelta] = useState('')
  const [dir, setDir] = useState('add')
  const projected = Number(item?.quantity || 0) + (dir === 'add' ? Number(delta || 0) : -Number(delta || 0))
  return (
    <div className="form-body">
      <div style={{ background: 'var(--surface2)', padding: '0.75rem 1rem', borderRadius: 8, marginBottom: 4 }}>
        <strong>{item?.name}</strong> · Current: <strong>{item?.quantity} {item?.unit}</strong>
      </div>
      <div className="type-selector">
        <button className={`type-btn ${dir === 'add' ? 'active' : ''}`} style={dir === 'add' ? { borderColor: '#10b981', color: '#10b981', background: '#d1fae522' } : {}} onClick={() => setDir('add')}>➕ Add Stock</button>
        <button className={`type-btn ${dir === 'remove' ? 'active' : ''}`} style={dir === 'remove' ? { borderColor: '#ef4444', color: '#ef4444', background: '#fee2e222' } : {}} onClick={() => setDir('remove')}>➖ Remove Stock</button>
      </div>
      <label>Quantity *</label>
      <input type="number" min="0.001" step="0.001" value={delta} onChange={e => setDelta(e.target.value)} placeholder="Enter amount" autoFocus />
      {delta && <p style={{ fontSize: '0.875rem', color: 'var(--text-2)' }}>After: <strong>{projected.toFixed(3)} {item?.unit}</strong></p>}
      <div className="form-actions">
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" onClick={() => onSave(dir === 'add' ? Number(delta) : -Number(delta))} disabled={!delta || Number(delta) <= 0}>Confirm</button>
      </div>
    </div>
  )
}

export default function Inventory() {
  const { showToast } = useApp()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [adjustItem, setAdjustItem] = useState(null)
  const [lowOnly, setLowOnly] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try { setItems(await inventoryApi.getAll()) }
    finally { setLoading(false) }
  }

  async function handleSave(form) {
    try {
      await inventoryApi.upsert(form)
      showToast(editing ? 'Item updated' : 'Item added')
      setShowForm(false); setEditing(null); load()
    } catch (e) { showToast(e.message, 'error') }
  }

  async function handleAdjust(delta) {
    try {
      await inventoryApi.adjust(adjustItem.id, delta)
      showToast('Stock adjusted')
      setAdjustItem(null); load()
    } catch (e) { showToast(e.message, 'error') }
  }

  async function handleDelete(id) {
    if (!confirm('Delete this item?')) return
    try { await inventoryApi.delete(id); load() }
    catch (e) { showToast(e.message, 'error') }
  }

  const filtered = items.filter(i => !lowOnly || Number(i.quantity) <= Number(i.min_quantity))
  const lowCount = items.filter(i => Number(i.quantity) <= Number(i.min_quantity)).length

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Inventory</h1>
          <p>{items.length} items · {lowCount > 0 ? <span style={{ color: '#ef4444' }}>⚠️ {lowCount} low stock</span> : 'All stocked'}</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className="btn btn-ghost" onClick={load}><RefreshCw size={14} /></button>
          <button className="btn btn-primary" onClick={() => { setEditing(null); setShowForm(true) }}><Plus size={14} /> Add Item</button>
        </div>
      </div>

      <div className="toolbar">
        <label className="toggle-label">
          <input type="checkbox" checked={lowOnly} onChange={e => setLowOnly(e.target.checked)} />
          Low Stock Only
        </label>
      </div>

      {lowCount > 0 && (
        <div className="alert-banner">
          <AlertTriangle size={16} /> {lowCount} item{lowCount > 1 ? 's are' : ' is'} running low — restock needed.
        </div>
      )}

      <div className="card table-card">
        {loading ? <div className="loading-rows">{[...Array(6)].map((_, i) => <div key={i} className="skeleton row-skel" />)}</div> : (
          <table className="table">
            <thead>
              <tr><th>Item</th><th>Unit</th><th>Quantity</th><th>Min Qty</th><th>Cost/Unit</th><th>Stock Value</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 && <tr><td colSpan={8}><div className="empty-state" style={{ padding: '2rem' }}><Package size={40} /><p>No inventory items</p></div></td></tr>}
              {filtered.map(item => {
                const isLow = Number(item.quantity) <= Number(item.min_quantity)
                const stockValue = Number(item.quantity) * Number(item.cost_per_unit)
                return (
                  <tr key={item.id} className={isLow ? 'row-warn' : ''}>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.unit}</td>
                    <td>
                      <button className="qty-btn" onClick={() => setAdjustItem(item)}>
                        {Number(item.quantity).toFixed(2)}
                      </button>
                    </td>
                    <td style={{ color: 'var(--text-2)' }}>{Number(item.min_quantity).toFixed(2)}</td>
                    <td>RM {Number(item.cost_per_unit).toFixed(4)}</td>
                    <td>RM {stockValue.toFixed(2)}</td>
                    <td>
                      {isLow
                        ? <span className="status-pill" style={{ background: '#fee2e2', color: '#ef4444' }}>⚠️ Low</span>
                        : <span className="status-pill" style={{ background: '#d1fae5', color: '#065f46' }}>✓ OK</span>
                      }
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="icon-btn" onClick={() => { setEditing(item); setShowForm(true) }}><Edit2 size={14} /></button>
                        <button className="icon-btn danger" onClick={() => handleDelete(item.id)}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={showForm} onClose={() => { setShowForm(false); setEditing(null) }} title={editing ? 'Edit Item' : 'Add Inventory Item'} size="sm">
        <InventoryForm initial={editing} onSave={handleSave} onCancel={() => { setShowForm(false); setEditing(null) }} />
      </Modal>

      <Modal open={!!adjustItem} onClose={() => setAdjustItem(null)} title="Adjust Stock" size="sm">
        <AdjustForm item={adjustItem} onSave={handleAdjust} onCancel={() => setAdjustItem(null)} />
      </Modal>
    </div>
  )
}
