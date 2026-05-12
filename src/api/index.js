import { supabase } from '../lib/supabase'

// ── TABLES ──────────────────────────────────────────────────
export const tablesApi = {
  async getAll() {
    const { data, error } = await supabase
      .from('tables')
      .select('*, active_order:orders(id,order_number,status,total_amount,created_at)')
      .neq('orders.status', 'completed')
      .neq('orders.status', 'cancelled')
      .order('number')
    if (error) throw error
    return data
  },
  async updateStatus(id, status) {
    const { error } = await supabase.from('tables').update({ status }).eq('id', id)
    if (error) throw error
  },
  async upsert(table) {
    const { data, error } = await supabase.from('tables').upsert(table).select().single()
    if (error) throw error
    return data
  },
  async delete(id) {
    const { error } = await supabase.from('tables').delete().eq('id', id)
    if (error) throw error
  }
}

// ── MENU CATEGORIES ─────────────────────────────────────────
export const menuCategoriesApi = {
  async getAll() {
    const { data, error } = await supabase
      .from('menu_categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order')
    if (error) throw error
    return data
  },
  async upsert(cat) {
    const { data, error } = await supabase.from('menu_categories').upsert(cat).select().single()
    if (error) throw error
    return data
  },
  async delete(id) {
    const { error } = await supabase.from('menu_categories').delete().eq('id', id)
    if (error) throw error
  }
}

// ── MENU ITEMS ───────────────────────────────────────────────
export const menuItemsApi = {
  async getAll({ categoryId = '', available = null } = {}) {
    let q = supabase
      .from('menu_items')
      .select('*, category:menu_categories(id,name,icon)')
      .order('name')
    if (categoryId) q = q.eq('category_id', categoryId)
    if (available !== null) q = q.eq('is_available', available)
    const { data, error } = await q
    if (error) throw error
    return data
  },
  async upsert(item) {
    const { data, error } = await supabase.from('menu_items').upsert(item).select().single()
    if (error) throw error
    return data
  },
  async delete(id) {
    const { error } = await supabase.from('menu_items').delete().eq('id', id)
    if (error) throw error
  },
  async toggleAvailable(id, is_available) {
    const { error } = await supabase.from('menu_items').update({ is_available }).eq('id', id)
    if (error) throw error
  }
}

// ── ORDERS ───────────────────────────────────────────────────
export const ordersApi = {
  async getActive() {
    const { data, error } = await supabase
      .from('orders')
      .select(`*, table:tables(id,number,name), items:order_items(*, menu_item:menu_items(id,name))`)
      .not('status', 'in', '(completed,cancelled)')
      .order('created_at', { ascending: false })
    if (error) throw error
    return data
  },

  async getAll({ from, to, status = '' } = {}) {
    let q = supabase
      .from('orders')
      .select(`*, table:tables(number,name), items:order_items(id,name,quantity,price,status)`)
      .order('created_at', { ascending: false })
    if (status) q = q.eq('status', status)
    if (from) q = q.gte('created_at', from)
    if (to) q = q.lte('created_at', to)
    const { data, error } = await q
    if (error) throw error
    return data
  },

  async getById(id) {
    const { data, error } = await supabase
      .from('orders')
      .select(`*, table:tables(id,number,name,area), items:order_items(*, menu_item:menu_items(id,name,category_id)), payments(*)`)
      .eq('id', id)
      .single()
    if (error) throw error
    return data
  },

  async create(order) {
    const { items, ...orderData } = order
    const { data, error } = await supabase
      .from('orders')
      .insert({ ...orderData, order_number: '' })
      .select()
      .single()
    if (error) throw error

    if (items?.length) {
      const { error: ie } = await supabase.from('order_items').insert(
        items.map(i => ({ order_id: data.id, menu_item_id: i.menu_item_id, name: i.name, price: i.price, quantity: i.quantity, notes: i.notes || null }))
      )
      if (ie) throw ie
    }
    return data
  },

  async addItems(orderId, items) {
    const { error } = await supabase.from('order_items').insert(
      items.map(i => ({ order_id: orderId, menu_item_id: i.menu_item_id, name: i.name, price: i.price, quantity: i.quantity, notes: i.notes || null }))
    )
    if (error) throw error
  },

  async updateStatus(id, status) {
    const { error } = await supabase.from('orders').update({ status }).eq('id', id)
    if (error) throw error
  },

  async updateTotals(id, totals) {
    const { error } = await supabase.from('orders').update(totals).eq('id', id)
    if (error) throw error
  },

  async pay(id, { method, payments, total_amount, discount_amount, tax_amount, service_charge, subtotal }) {
    // Update order
    const { error } = await supabase.from('orders').update({
      payment_method: method,
      payment_status: 'paid',
      status: 'completed',
      paid_at: new Date().toISOString(),
      total_amount,
      discount_amount,
      tax_amount,
      service_charge,
      subtotal
    }).eq('id', id)
    if (error) throw error

    // Insert payment records
    const { error: pe } = await supabase.from('payments').insert(
      payments.map(p => ({ order_id: id, method: p.method, amount: p.amount, reference: p.reference || null }))
    )
    if (pe) throw pe
  },

  async cancel(id) {
    const { error } = await supabase.from('orders').update({ status: 'cancelled' }).eq('id', id)
    if (error) throw error
  },

  async removeItem(itemId) {
    const { error } = await supabase.from('order_items').delete().eq('id', itemId)
    if (error) throw error
  },

  async updateItemQty(itemId, quantity) {
    if (quantity <= 0) return ordersApi.removeItem(itemId)
    const { error } = await supabase.from('order_items').update({ quantity }).eq('id', itemId)
    if (error) throw error
  },

  async updateItemStatus(itemId, status) {
    const { error } = await supabase.from('order_items').update({ status }).eq('id', itemId)
    if (error) throw error
  },

  // Sales stats
  async getSalesStats({ from, to } = {}) {
    let q = supabase
      .from('orders')
      .select('total_amount, subtotal, discount_amount, tax_amount, service_charge, payment_method, created_at, items:order_items(quantity, price)')
      .eq('payment_status', 'paid')
    if (from) q = q.gte('created_at', from)
    if (to) q = q.lte('created_at', to)
    const { data, error } = await q
    if (error) throw error
    return data
  },

  async getTopItems({ from, to, limit = 10 } = {}) {
    let q = supabase
      .from('order_items')
      .select('name, quantity, price, order:orders(payment_status, created_at)')
      .eq('orders.payment_status', 'paid')
    if (from) q = q.gte('orders.created_at', from)
    const { data, error } = await q
    if (error) throw error
    // Aggregate
    const map = {}
    data?.forEach(i => {
      if (!i.order || i.order.payment_status !== 'paid') return
      if (!map[i.name]) map[i.name] = { name: i.name, qty: 0, revenue: 0 }
      map[i.name].qty += i.quantity
      map[i.name].revenue += i.quantity * i.price
    })
    return Object.values(map).sort((a, b) => b.qty - a.qty).slice(0, limit)
  }
}

// ── INVENTORY ────────────────────────────────────────────────
export const inventoryApi = {
  async getAll() {
    const { data, error } = await supabase.from('inventory_items').select('*').order('name')
    if (error) throw error
    return data
  },
  async upsert(item) {
    const { data, error } = await supabase.from('inventory_items').upsert(item).select().single()
    if (error) throw error
    return data
  },
  async delete(id) {
    const { error } = await supabase.from('inventory_items').delete().eq('id', id)
    if (error) throw error
  },
  async adjust(id, delta) {
    const { data: current } = await supabase.from('inventory_items').select('quantity').eq('id', id).single()
    const { error } = await supabase.from('inventory_items').update({ quantity: (current?.quantity || 0) + delta }).eq('id', id)
    if (error) throw error
  }
}
