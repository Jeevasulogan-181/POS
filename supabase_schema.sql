-- ============================================================
-- F&B POS SYSTEM — SUPABASE SCHEMA
-- Run this entire script in Supabase SQL Editor
-- ============================================================

-- TABLES (dining areas)
CREATE TABLE IF NOT EXISTS tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number INTEGER NOT NULL UNIQUE,
  name TEXT,
  capacity INTEGER DEFAULT 4,
  area TEXT DEFAULT 'Main',
  status TEXT DEFAULT 'available' CHECK (status IN ('available','occupied','reserved','cleaning')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- MENU CATEGORIES
CREATE TABLE IF NOT EXISTS menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  icon TEXT DEFAULT '🍽️',
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true
);

-- MENU ITEMS
CREATE TABLE IF NOT EXISTS menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  category_id uuid REFERENCES menu_categories(id) ON DELETE SET NULL,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  cost_price NUMERIC(10,2) DEFAULT 0,
  image_url TEXT,
  is_available BOOLEAN DEFAULT true,
  track_inventory BOOLEAN DEFAULT false,
  stock_count INTEGER DEFAULT 0,
  prep_time_mins INTEGER DEFAULT 5,
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ORDERS
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT UNIQUE NOT NULL,
  table_id uuid REFERENCES tables(id) ON DELETE SET NULL,
  order_type TEXT DEFAULT 'dine_in' CHECK (order_type IN ('dine_in','takeaway','delivery')),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','confirmed','preparing','ready','served','completed','cancelled')),
  customer_name TEXT,
  customer_phone TEXT,
  notes TEXT,
  subtotal NUMERIC(10,2) DEFAULT 0,
  discount_amount NUMERIC(10,2) DEFAULT 0,
  tax_amount NUMERIC(10,2) DEFAULT 0,
  service_charge NUMERIC(10,2) DEFAULT 0,
  total_amount NUMERIC(10,2) DEFAULT 0,
  payment_method TEXT CHECK (payment_method IN ('cash','card','ewallet','mixed')),
  payment_status TEXT DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','paid','refunded')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ORDER ITEMS
CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL REFERENCES menu_items(id),
  name TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  notes TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','preparing','ready','served')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- PAYMENTS
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('cash','card','ewallet')),
  amount NUMERIC(10,2) NOT NULL,
  reference TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- INVENTORY (linked to menu items)
CREATE TABLE IF NOT EXISTS inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  unit TEXT DEFAULT 'pcs',
  quantity NUMERIC(12,3) DEFAULT 0,
  min_quantity NUMERIC(12,3) DEFAULT 0,
  cost_per_unit NUMERIC(10,4) DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- MENU ITEM <> INVENTORY (recipe mapping)
CREATE TABLE IF NOT EXISTS menu_item_ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  inventory_item_id uuid NOT NULL REFERENCES inventory_items(id) ON DELETE CASCADE,
  quantity_used NUMERIC(10,4) NOT NULL DEFAULT 1
);

-- ──────────────────────────────────────────────────────────
-- FUNCTIONS & TRIGGERS
-- ──────────────────────────────────────────────────────────

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION fn_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_menu_items_updated_at
BEFORE UPDATE ON menu_items FOR EACH ROW EXECUTE FUNCTION fn_updated_at();

CREATE OR REPLACE TRIGGER trg_orders_updated_at
BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION fn_updated_at();

-- Auto-generate order number
CREATE OR REPLACE FUNCTION fn_order_number()
RETURNS TRIGGER AS $$
BEGIN
  NEW.order_number := 'ORD-' || TO_CHAR(now(), 'YYYYMMDD') || '-' || LPAD(CAST(nextval('order_seq') AS TEXT), 4, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE SEQUENCE IF NOT EXISTS order_seq START 1;

CREATE OR REPLACE TRIGGER trg_order_number
BEFORE INSERT ON orders FOR EACH ROW
WHEN (NEW.order_number IS NULL OR NEW.order_number = '')
EXECUTE FUNCTION fn_order_number();

-- Deduct inventory when order item is prepared
CREATE OR REPLACE FUNCTION fn_deduct_inventory()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'preparing' AND OLD.status = 'pending' THEN
    UPDATE inventory_items i
    SET quantity = i.quantity - (mii.quantity_used * NEW.quantity)
    FROM menu_item_ingredients mii
    WHERE mii.menu_item_id = NEW.menu_item_id
      AND mii.inventory_item_id = i.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_deduct_inventory
AFTER UPDATE ON order_items FOR EACH ROW EXECUTE FUNCTION fn_deduct_inventory();

-- Update table status when order changes
CREATE OR REPLACE FUNCTION fn_sync_table_status()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.table_id IS NOT NULL THEN
    IF NEW.status IN ('completed','cancelled') THEN
      UPDATE tables SET status = 'cleaning' WHERE id = NEW.table_id;
    ELSIF NEW.status = 'confirmed' OR NEW.status = 'preparing' THEN
      UPDATE tables SET status = 'occupied' WHERE id = NEW.table_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_sync_table_status
AFTER UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION fn_sync_table_status();

-- ──────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY
-- ──────────────────────────────────────────────────────────
ALTER TABLE tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_item_ingredients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all" ON tables FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON menu_categories FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON menu_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON orders FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON order_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON payments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON inventory_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all" ON menu_item_ingredients FOR ALL USING (true) WITH CHECK (true);

-- ──────────────────────────────────────────────────────────
-- SEED DATA
-- ──────────────────────────────────────────────────────────

INSERT INTO menu_categories (name, icon, sort_order) VALUES
  ('Beverages', '☕', 1),
  ('Mains', '🍛', 2),
  ('Snacks', '🍟', 3),
  ('Desserts', '🍰', 4),
  ('Specials', '⭐', 5)
ON CONFLICT DO NOTHING;

INSERT INTO tables (number, name, capacity, area) VALUES
  (1, 'T-01', 2, 'Indoor'), (2, 'T-02', 4, 'Indoor'), (3, 'T-03', 4, 'Indoor'),
  (4, 'T-04', 6, 'Indoor'), (5, 'T-05', 2, 'Outdoor'), (6, 'T-06', 4, 'Outdoor'),
  (7, 'T-07', 4, 'Outdoor'), (8, 'T-08', 8, 'VIP'), (9, 'T-09', 6, 'VIP'), (10, 'T-10', 4, 'Bar')
ON CONFLICT DO NOTHING;
