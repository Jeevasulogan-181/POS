import { useEffect, useState } from 'react'
import { Plus, Edit2, Trash2, ToggleLeft, ToggleRight, Search, Tag } from 'lucide-react'
import { menuItemsApi, menuCategoriesApi } from '../api'
import { useApp } from '../contexts/AppContext'
import Modal from '../components/shared/Modal'

function MenuItemForm({ initial, categories, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: '', description: '', price: '', cost_price: '', prep_time_mins: 5,
    category_id: '', unit: 'pcs', is_available: true, tags: [],
    ...initial,
    category_id: initial?.category_id || initial?.category?.id || '',
  })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const [tagInput, setTagInput] = useState('')

  function addTag() {
    if (tagInput.trim() && !form.tags?.includes(tagInput.trim())) {
      set('tags', [...(form.tags || []), tagInput.trim()])
      setTagInput('')
    }
  }
  function removeTag(t) { set('tags', form.tags.filter(x => x !== t)) }

  return (
    <div className="form-body">
      <div className="form-row">
        <div><label>Item Name *</label><input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Nasi Lemak" /></div>
        <div><label>Category</label>
          <select value={form.category_id} onChange={e => set('category_id', e.target.value)}>
            <option value="">— None —</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </select>
        </div>
      </div>
      <label>Description</label>
      <textarea value={form.description || ''} onChange={e => set('description', e.target.value)} rows={2} placeholder="Optional description" />
      <div className="form-row cols3">
        <div><label>Selling Price (RM) *</label><input type="number" min="0" step="0.01" value={form.price} onChange={e => set('price', e.target.value)} /></div>
        <div><label>Cost Price (RM)</label><input type="number" min="0" step="0.01" value={form.cost_price || ''} onChange={e => set('cost_price', e.target.value)} /></div>
        <div><label>Prep Time (mins)</label><input type="number" min="1" value={form.prep_time_mins} onChange={e => set('prep_time_mins', e.target.value)} /></div>
      </div>
      <label>Tags</label>
      <div className="tag-input-row">
        <input value={tagInput} onChange={e => setTagInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())} placeholder="Add tag + Enter" />
        <button className="btn btn-ghost" onClick={addTag}>Add</button>
      </div>
      <div className="tags-row">
        {form.tags?.map(t => (
          <span key={t} className="tag-chip">{t} <button onClick={() => removeTag(t)}>×</button></span>
        ))}
      </div>
      <label className="toggle-label">
        <input type="checkbox" checked={form.is_available} onChange={e => set('is_available', e.target.checked)} />
        Available for ordering
      </label>
      <div className="form-actions">
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" onClick={() => onSave({ ...form, category_id: form.category_id || null })} disabled={!form.name || !form.price}>Save</button>
      </div>
    </div>
  )
}

function CategoryForm({ initial, onSave, onCancel }) {
  const EMOJIS = ['☕','🍛','🍟','🍰','⭐','🥗','🍜','🥤','🍳','🥩','🍕','🌮','🍱','🥘']
  const [form, setForm] = useState({ name: '', icon: '🍽️', sort_order: 0, ...initial })
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  return (
    <div className="form-body">
      <label>Category Name *</label>
      <input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Beverages" />
      <label>Icon</label>
      <div className="emoji-picker">
        {EMOJIS.map(e => (
          <button key={e} className={`emoji-btn ${form.icon === e ? 'selected' : ''}`} onClick={() => set('icon', e)}>{e}</button>
        ))}
      </div>
      <label>Sort Order</label>
      <input type="number" min="0" value={form.sort_order} onChange={e => set('sort_order', Number(e.target.value))} />
      <div className="form-actions">
        <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" onClick={() => onSave(form)} disabled={!form.name}>Save</button>
      </div>
    </div>
  )
}

export default function MenuManager() {
  const { showToast } = useApp()
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('items')
  const [catFilter, setCatFilter] = useState('')
  const [search, setSearch] = useState('')
  const [showItemForm, setShowItemForm] = useState(false)
  const [showCatForm, setShowCatForm] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [editingCat, setEditingCat] = useState(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const [i, c] = await Promise.all([menuItemsApi.getAll(), menuCategoriesApi.getAll()])
      setItems(i); setCategories(c)
    } finally { setLoading(false) }
  }

  async function handleSaveItem(form) {
    try {
      await menuItemsApi.upsert(form)
      showToast(editingItem ? 'Item updated' : 'Item created')
      setShowItemForm(false); setEditingItem(null); load()
    } catch (e) { showToast(e.message, 'error') }
  }

  async function handleSaveCat(form) {
    try {
      await menuCategoriesApi.upsert(form)
      showToast(editingCat ? 'Category updated' : 'Category created')
      setShowCatForm(false); setEditingCat(null); load()
    } catch (e) { showToast(e.message, 'error') }
  }

  async function toggleAvailable(item) {
    try {
      await menuItemsApi.toggleAvailable(item.id, !item.is_available)
      load()
    } catch (e) { showToast(e.message, 'error') }
  }

  async function handleDeleteItem(id) {
    if (!confirm('Delete this menu item?')) return
    try { await menuItemsApi.delete(id); load() }
    catch (e) { showToast(e.message, 'error') }
  }

  async function handleDeleteCat(id) {
    if (!confirm('Delete this category?')) return
    try { await menuCategoriesApi.delete(id); load() }
    catch (e) { showToast(e.message, 'error') }
  }

  const filteredItems = items.filter(i =>
    (!catFilter || i.category_id === catFilter) &&
    (!search || i.name.toLowerCase().includes(search.toLowerCase()))
  )

  const margin = (item) => {
    if (!item.cost_price || !item.price) return null
    return (((item.price - item.cost_price) / item.price) * 100).toFixed(1)
  }

  return (
    <div className="page">
      <div className="page-header">
        <div><h1>Menu Manager</h1><p>{items.length} items · {categories.length} categories</p></div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {tab === 'items'
            ? <button className="btn btn-primary" onClick={() => { setEditingItem(null); setShowItemForm(true) }}><Plus size={14} /> Add Item</button>
            : <button className="btn btn-primary" onClick={() => { setEditingCat(null); setShowCatForm(true) }}><Plus size={14} /> Add Category</button>
          }
        </div>
      </div>

      <div className="menu-tabs">
        <button className={`menu-tab ${tab === 'items' ? 'active' : ''}`} onClick={() => setTab('items')}>Menu Items</button>
        <button className={`menu-tab ${tab === 'categories' ? 'active' : ''}`} onClick={() => setTab('categories')}>Categories</button>
      </div>

      {tab === 'items' && (
        <>
          <div className="toolbar">
            <div className="search-box" style={{ maxWidth: 260 }}>
              <Search size={14} />
              <input placeholder="Search items..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select value={catFilter} onChange={e => setCatFilter(e.target.value)}>
              <option value="">All Categories</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
            </select>
          </div>
          <div className="card table-card">
            {loading ? <div className="loading-rows">{[...Array(6)].map((_, i) => <div key={i} className="skeleton row-skel" />)}</div> : (
              <table className="table">
                <thead><tr><th>Item</th><th>Category</th><th>Price</th><th>Cost</th><th>Margin</th><th>Prep</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {filteredItems.length === 0 && <tr><td colSpan={8}><div className="empty-state" style={{ padding: '2rem' }}>No items found</div></td></tr>}
                  {filteredItems.map(item => (
                    <tr key={item.id}>
                      <td>
                        <div className="product-name">
                          <strong>{item.category?.icon || '🍽️'} {item.name}</strong>
                          {item.description && <small>{item.description}</small>}
                          {item.tags?.length > 0 && <div className="inline-tags">{item.tags.map(t => <span key={t} className="tag-chip mini">{t}</span>)}</div>}
                        </div>
                      </td>
                      <td>{item.category ? <span className="chip">{item.category.name}</span> : '—'}</td>
                      <td><strong>RM {Number(item.price).toFixed(2)}</strong></td>
                      <td style={{ color: 'var(--text-2)' }}>{item.cost_price ? `RM ${Number(item.cost_price).toFixed(2)}` : '—'}</td>
                      <td>
                        {margin(item) !== null
                          ? <span className="status-pill" style={{ background: '#d1fae5', color: '#065f46' }}>{margin(item)}%</span>
                          : '—'}
                      </td>
                      <td>{item.prep_time_mins}m</td>
                      <td>
                        <button className="icon-btn" onClick={() => toggleAvailable(item)} title="Toggle availability">
                          {item.is_available ? <ToggleRight size={20} color="#10b981" /> : <ToggleLeft size={20} color="#d1d5db" />}
                        </button>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button className="icon-btn" onClick={() => { setEditingItem(item); setShowItemForm(true) }}><Edit2 size={14} /></button>
                          <button className="icon-btn danger" onClick={() => handleDeleteItem(item.id)}><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {tab === 'categories' && (
        <div className="cat-grid">
          {loading ? [...Array(5)].map((_, i) => <div key={i} className="skeleton cat-skel" />) :
            categories.map(c => (
              <div key={c.id} className="cat-card">
                <span className="cat-emoji">{c.icon}</span>
                <div className="cat-info">
                  <strong>{c.name}</strong>
                  <small>{items.filter(i => i.category_id === c.id).length} items</small>
                </div>
                <div className="row-actions">
                  <button className="icon-btn" onClick={() => { setEditingCat(c); setShowCatForm(true) }}><Edit2 size={14} /></button>
                  <button className="icon-btn danger" onClick={() => handleDeleteCat(c.id)}><Trash2 size={14} /></button>
                </div>
              </div>
            ))
          }
        </div>
      )}

      <Modal open={showItemForm} onClose={() => { setShowItemForm(false); setEditingItem(null) }} title={editingItem ? 'Edit Menu Item' : 'Add Menu Item'} size="md">
        <MenuItemForm initial={editingItem} categories={categories} onSave={handleSaveItem} onCancel={() => { setShowItemForm(false); setEditingItem(null) }} />
      </Modal>

      <Modal open={showCatForm} onClose={() => { setShowCatForm(false); setEditingCat(null) }} title={editingCat ? 'Edit Category' : 'Add Category'} size="sm">
        <CategoryForm initial={editingCat} onSave={handleSaveCat} onCancel={() => { setShowCatForm(false); setEditingCat(null) }} />
      </Modal>
    </div>
  )
}
