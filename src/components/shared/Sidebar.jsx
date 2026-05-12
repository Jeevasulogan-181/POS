import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, ShoppingCart, Grid3X3, UtensilsCrossed,
  BarChart3, Package, Settings, ChefHat, ChevronRight
} from 'lucide-react'

const NAV = [
  { to: '/', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/pos', label: 'POS Cashier', Icon: ShoppingCart },
  { to: '/tables', label: 'Table Map', Icon: Grid3X3 },
  { to: '/kitchen', label: 'Kitchen Display', Icon: ChefHat },
  { to: '/orders', label: 'Orders', Icon: UtensilsCrossed },
  { to: '/reports', label: 'Reports', Icon: BarChart3 },
  { to: '/inventory', label: 'Inventory', Icon: Package },
  { to: '/menu', label: 'Menu Manager', Icon: Settings },
]

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-icon"><ChefHat size={20} /></div>
        <div>
          <span className="brand-name">CaféPOS</span>
          <span className="brand-sub">F&B System</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {NAV.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={17} />
            <span>{label}</span>
            <ChevronRight size={13} className="nav-arrow" />
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="online-dot" />
        <span>Online · Supabase</span>
      </div>
    </aside>
  )
}
