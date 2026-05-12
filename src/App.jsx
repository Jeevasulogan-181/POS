import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AppProvider } from './contexts/AppContext'
import Sidebar from './components/shared/Sidebar'
import Dashboard from './pages/Dashboard'
import POS from './pages/POS'
import Tables from './pages/Tables'
import Kitchen from './pages/Kitchen'
import Orders from './pages/Orders'
import Reports from './pages/Reports'
import Inventory from './pages/Inventory'
import MenuManager from './pages/MenuManager'
import './index.css'

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <div className="app-shell">
          <Sidebar />
          <main className="main-content">
            <Routes>
              <Route path="/"          element={<Dashboard />} />
              <Route path="/pos"       element={<POS />} />
              <Route path="/tables"    element={<Tables />} />
              <Route path="/kitchen"   element={<Kitchen />} />
              <Route path="/orders"    element={<Orders />} />
              <Route path="/reports"   element={<Reports />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/menu"      element={<MenuManager />} />
            </Routes>
          </main>
        </div>
      </AppProvider>
    </BrowserRouter>
  )
}
