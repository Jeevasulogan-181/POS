import { useEffect, useState, useCallback } from 'react'
import { Search, Plus, Minus, Trash2, CreditCard, Banknote, Wallet, ChevronDown, X, Tag, Printer } from 'lucide-react'
import { menuItemsApi, menuCategoriesApi, tablesApi, ordersApi } from '../api'
import { useApp } from '../contexts/AppContext'
import Modal from '../components/shared/Modal'

const TAX_RATE = 0.06
const SERVICE_RATE = 0.10

export default function POS() {
  const { showToast } = useApp()
  const [categories, setCategories] = useState([])
  const [menuItems, setMenuItems] = useState([])
  const [tables, setTables] = useState([])
  const [activeCat, setActiveCat] = useState('all')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState([])
  const [orderType, setOrderType] = useState('dine_in')
  const [selectedTable, setSelectedTable] = useState(null)
  const [discount, setDiscount] = useState(0)
  const [applyTax, setApplyTax] = useState(true)
  const [applyService, setApplyService] = useState(true)
  const [customerName, setCustomerName] = useState('')
  const [notes, setNotes] = useState('')
  const [showPayModal, setShowPayModal] = useState(false)
  const [showTableModal, setShowTableModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    try {
      const [cats, items, tbls] = await Promise.all([
        menuCategoriesApi.getAll(),
        menuItemsApi.getAll({ available: true }),
        tablesApi.getAll()
      ])
      setCategories(cats)
      setMenuItems(items)
      setTables(tbls)
    } finally { setLoading(false) }
  }

  const filtered = menuItems.filter(item => {
    const matchCat = activeCat === 'all' || item.category_id === activeCat
    const matchSearch = item.name.toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  function addToCart(item) {
    setCart(prev => {
      const existing = prev.find(c => c.menu_item_id === item.id)
      if (existing) return prev.map(c => c.menu_item_id === item.id ? { ...c, quantity: c.quantity + 1 } : c)
      return [...prev, { menu_item_id: item.id, name: item.name, price: item.price, quantity: 1, notes: '' }]
    })
  }

  function updateQty(menuItemId, delta) {
    setCart(prev => prev
      .map(c => c.menu_item_id === menuItemId ? { ...c, quantity: c.quantity + delta } : c)
      .filter(c => c.quantity > 0)
    )
  }

  function removeFromCart(menuItemId) {
    setCart(prev => prev.filter(c => c.menu_item_id !== menuItemId))
  }

  function updateItemNote(menuItemId, note) {
    setCart(prev => prev.map(c => c.menu_item_id === menuItemId ? { ...c, notes: note } : c))
  }

  const subtotal = cart.reduce((s, c) => s + c.price * c.quantity, 0)
  const discountAmt = Math.min(discount, subtotal)
  const taxable = subtotal - discountAmt
  const taxAmt = applyTax ? taxable * TAX_RATE : 0
  const serviceAmt = applyService ? taxable * SERVICE_RATE : 0
  const total = taxable + taxAmt + serviceAmt

  async function handlePlaceOrder() {
    if (!cart.length) return showToast('Add items to cart first', 'warning')
    if (orderType === 'dine_in' && !selectedTable) return showToast('Select a table', 'warning')
    setProcessing(true)
    try {
      await ordersApi.create({
        table_id: selectedTable?.id || null,
        order_type: orderType,
        customer_name: customerName || null,
        notes: notes || null,
        status: 'confirmed',
        subtotal,
        discount_amount: discountAmt,
        tax_amount: taxAmt,
        service_charge: serviceAmt,
        total_amount: total,
        items: cart
      })
      showToast('Order placed! 🎉')
      clearCart()
    } catch (e) {
      showToast(e.message, 'error')
    } finally { setProcessing(false) }
  }

  function clearCart() {
    setCart([]); setDiscount(0); setCustomerName(''); setNotes(''); setSelectedTable(null)
  }

  return (
    <div className="pos-shell">
      {/* ── LEFT: MENU ── */}
      <div className="pos-menu">
        <div className="pos-menu-header">
          <div className="search-box">
            <Search size={15} />
            <input placeholder="Search menu..." value={search} onChange={e => setSearch(e.target.value)} />
            {search && <button onClick={() => setSearch('')}><X size={14} /></button>}
          </div>
          <div className="cat-tabs">
            <button className={`cat-tab ${activeCat === 'all' ? 'active' : ''}`} onClick={() => setActiveCat('all')}>
              🍽️ All
            </button>
            {categories.map(c => (
              <button key={c.id} className={`cat-tab ${activeCat === c.id ? 'active' : ''}`} onClick={() => setActiveCat(c.id)}>
                {c.icon} {c.name}
              </button>
            ))}
          </div>
        </div>

        <div className="menu-grid">
          {loading ? [...Array(12)].map((_, i) => <div key={i} className="skeleton menu-item-skel" />) :
            filtered.length === 0 ? <div className="empty-state">No items found</div> :
            filtered.map(item => (
              <button key={item.id} className="menu-item-card" onClick={() => addToCart(item)}>
                <div className="menu-item-emoji">{item.category?.icon || '🍽️'}</div>
                <div className="menu-item-info">
                  <span className="menu-item-name">{item.name}</span>
                  <span className="menu-item-price">RM {Number(item.price).toFixed(2)}</span>
                </div>
                {item.prep_time_mins && <span className="prep-badge">{item.prep_time_mins}m</span>}
              </button>
            ))
          }
        </div>
      </div>

      {/* ── RIGHT: CART ── */}
      <div className="pos-cart">
        {/* Order Type */}
        <div className="order-type-row">
          {['dine_in', 'takeaway', 'delivery'].map(t => (
            <button key={t} className={`type-pill ${orderType === t ? 'active' : ''}`} onClick={() => setOrderType(t)}>
              {t === 'dine_in' ? '🪑' : t === 'takeaway' ? '🛍️' : '🚗'} {t.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Table & Customer */}
        <div className="cart-meta">
          {orderType === 'dine_in' && (
            <button className="meta-btn" onClick={() => setShowTableModal(true)}>
              🪑 {selectedTable ? `Table ${selectedTable.number}` : 'Select Table'}
              <ChevronDown size={13} />
            </button>
          )}
          <input
            className="meta-input"
            placeholder="Customer name (optional)"
            value={customerName}
            onChange={e => setCustomerName(e.target.value)}
          />
        </div>

        {/* Cart Items */}
        <div className="cart-items">
          {cart.length === 0 ? (
            <div className="cart-empty">
              <p>🛒</p>
              <span>Add items from the menu</span>
            </div>
          ) : cart.map(item => (
            <div key={item.menu_item_id} className="cart-item">
              <div className="cart-item-top">
                <span className="cart-item-name">{item.name}</span>
                <span className="cart-item-subtotal">RM {(item.price * item.quantity).toFixed(2)}</span>
              </div>
              <div className="cart-item-bottom">
                <div className="qty-control">
                  <button onClick={() => updateQty(item.menu_item_id, -1)}><Minus size={12} /></button>
                  <span>{item.quantity}</span>
                  <button onClick={() => updateQty(item.menu_item_id, 1)}><Plus size={12} /></button>
                </div>
                <span className="cart-unit-price">@ RM {Number(item.price).toFixed(2)}</span>
                <button className="trash-btn" onClick={() => removeFromCart(item.menu_item_id)}><Trash2 size={13} /></button>
              </div>
              <input
                className="item-note-input"
                placeholder="Item note..."
                value={item.notes}
                onChange={e => updateItemNote(item.menu_item_id, e.target.value)}
              />
            </div>
          ))}
        </div>

        {/* Notes */}
        <input className="order-notes" placeholder="Order notes..." value={notes} onChange={e => setNotes(e.target.value)} />

        {/* Totals */}
        <div className="totals">
          <div className="total-row">
            <span>Subtotal</span>
            <span>RM {subtotal.toFixed(2)}</span>
          </div>
          <div className="total-row discount-row">
            <span><Tag size={12} /> Discount</span>
            <div className="discount-input-wrap">
              <span>RM</span>
              <input type="number" min="0" value={discount} onChange={e => setDiscount(Number(e.target.value))} />
            </div>
          </div>
          <div className="total-row toggle-row">
            <label>
              <input type="checkbox" checked={applyTax} onChange={e => setApplyTax(e.target.checked)} />
              Tax (6% SST)
            </label>
            <span>{applyTax ? `RM ${taxAmt.toFixed(2)}` : '—'}</span>
          </div>
          <div className="total-row toggle-row">
            <label>
              <input type="checkbox" checked={applyService} onChange={e => setApplyService(e.target.checked)} />
              Service Charge (10%)
            </label>
            <span>{applyService ? `RM ${serviceAmt.toFixed(2)}` : '—'}</span>
          </div>
          <div className="total-row grand-total">
            <span>TOTAL</span>
            <span>RM {total.toFixed(2)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="cart-actions">
          <button className="btn btn-ghost" onClick={clearCart} disabled={!cart.length}>Clear</button>
          <button className="btn btn-secondary" onClick={handlePlaceOrder} disabled={!cart.length || processing}>
            {processing ? 'Placing...' : '📋 Place Order'}
          </button>
          <button className="btn btn-primary" onClick={() => cart.length && setShowPayModal(true)} disabled={!cart.length}>
            <CreditCard size={15} /> Pay Now
          </button>
        </div>
      </div>

      {/* ── TABLE PICKER ── */}
      <Modal open={showTableModal} onClose={() => setShowTableModal(false)} title="Select Table" size="md">
        <div style={{ padding: '1.5rem' }}>
          <div className="table-picker-grid">
            {tables.map(t => (
              <button
                key={t.id}
                className={`table-picker-btn ${t.status} ${selectedTable?.id === t.id ? 'selected' : ''}`}
                onClick={() => { setSelectedTable(t); setShowTableModal(false) }}
              >
                <span className="tp-num">{t.number}</span>
                <span className="tp-cap">{t.capacity} pax</span>
                <span className="tp-status">{t.status}</span>
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* ── PAYMENT MODAL ── */}
      <PaymentModal
        open={showPayModal}
        onClose={() => setShowPayModal(false)}
        total={total}
        subtotal={subtotal}
        discountAmt={discountAmt}
        taxAmt={taxAmt}
        serviceAmt={serviceAmt}
        cart={cart}
        orderType={orderType}
        selectedTable={selectedTable}
        customerName={customerName}
        notes={notes}
        onSuccess={() => { setShowPayModal(false); clearCart(); showToast('Payment recorded! ✅') }}
      />
    </div>
  )
}

function PaymentModal({ open, onClose, total, subtotal, discountAmt, taxAmt, serviceAmt, cart, orderType, selectedTable, customerName, notes, onSuccess }) {
  const { showToast } = useApp()
  const [method, setMethod] = useState('cash')
  const [cashGiven, setCashGiven] = useState('')
  const [ewalletRef, setEwalletRef] = useState('')
  const [cardRef, setCardRef] = useState('')
  const [processing, setProcessing] = useState(false)

  const change = method === 'cash' ? Math.max(0, Number(cashGiven) - total) : 0

  async function handlePay() {
    if (method === 'cash' && Number(cashGiven) < total) return showToast('Insufficient cash amount', 'warning')
    setProcessing(true)
    try {
      const order = await ordersApi.create({
        table_id: selectedTable?.id || null,
        order_type: orderType,
        customer_name: customerName || null,
        notes: notes || null,
        status: 'completed',
        subtotal,
        discount_amount: discountAmt,
        tax_amount: taxAmt,
        service_charge: serviceAmt,
        total_amount: total,
        payment_method: method,
        payment_status: 'paid',
        paid_at: new Date().toISOString(),
        items: cart
      })
      await ordersApi.pay(order.id, {
        method,
        payments: [{ method, amount: total, reference: method === 'card' ? cardRef : method === 'ewallet' ? ewalletRef : null }],
        total_amount: total,
        subtotal,
        discount_amount: discountAmt,
        tax_amount: taxAmt,
        service_charge: serviceAmt
      })
      onSuccess()
    } catch (e) {
      showToast(e.message, 'error')
    } finally { setProcessing(false) }
  }

  if (!open) return null

  return (
    <Modal open={open} onClose={onClose} title="Process Payment" size="sm">
      <div className="pay-modal-body">
        <div className="pay-summary">
          <div className="pay-row"><span>Subtotal</span><span>RM {subtotal.toFixed(2)}</span></div>
          {discountAmt > 0 && <div className="pay-row disc"><span>Discount</span><span>- RM {discountAmt.toFixed(2)}</span></div>}
          {taxAmt > 0 && <div className="pay-row"><span>SST 6%</span><span>RM {taxAmt.toFixed(2)}</span></div>}
          {serviceAmt > 0 && <div className="pay-row"><span>Service 10%</span><span>RM {serviceAmt.toFixed(2)}</span></div>}
          <div className="pay-row total"><span>TOTAL</span><span>RM {total.toFixed(2)}</span></div>
        </div>

        <div className="pay-methods">
          {[
            { id: 'cash', label: 'Cash', Icon: Banknote },
            { id: 'card', label: 'Card', Icon: CreditCard },
            { id: 'ewallet', label: 'E-Wallet', Icon: Wallet },
          ].map(({ id, label, Icon }) => (
            <button key={id} className={`pay-method-btn ${method === id ? 'active' : ''}`} onClick={() => setMethod(id)}>
              <Icon size={18} /> {label}
            </button>
          ))}
        </div>

        {method === 'cash' && (
          <div className="pay-field">
            <label>Cash Received (RM)</label>
            <input type="number" min={total} step="0.50" value={cashGiven} onChange={e => setCashGiven(e.target.value)} placeholder={total.toFixed(2)} autoFocus />
            {cashGiven && Number(cashGiven) >= total && (
              <div className="change-display">Change: <strong>RM {change.toFixed(2)}</strong></div>
            )}
            <div className="quick-cash">
              {[Math.ceil(total), Math.ceil(total / 5) * 5 + 5, Math.ceil(total / 10) * 10, Math.ceil(total / 50) * 50].filter((v, i, a) => a.indexOf(v) === i).slice(0, 4).map(v => (
                <button key={v} onClick={() => setCashGiven(v)}>RM {v}</button>
              ))}
            </div>
          </div>
        )}
        {method === 'card' && (
          <div className="pay-field">
            <label>Card Reference / Last 4 Digits</label>
            <input value={cardRef} onChange={e => setCardRef(e.target.value)} placeholder="e.g. 1234 or TXN-XXXXX" />
          </div>
        )}
        {method === 'ewallet' && (
          <div className="pay-field">
            <label>E-Wallet (Touch 'n Go / GrabPay / MAE)</label>
            <input value={ewalletRef} onChange={e => setEwalletRef(e.target.value)} placeholder="Reference / Transaction ID" />
          </div>
        )}

        <button className="btn btn-primary btn-full" onClick={handlePay} disabled={processing || (method === 'cash' && (!cashGiven || Number(cashGiven) < total))}>
          {processing ? 'Processing...' : `✅ Confirm Payment · RM ${total.toFixed(2)}`}
        </button>
      </div>
    </Modal>
  )
}
