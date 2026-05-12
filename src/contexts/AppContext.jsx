import { createContext, useContext, useState, useCallback, useReducer } from 'react'

// ── TOAST ────────────────────────────────────────────────────
const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now()
    setToasts(t => [...t, { id, message, type }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500)
  }, [])

  return (
    <AppContext.Provider value={{ showToast }}>
      {children}
      <div style={{ position: 'fixed', bottom: '1.5rem', right: '1.5rem', zIndex: 9999, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {toasts.map(t => (
          <div key={t.id} style={{
            padding: '0.75rem 1.25rem',
            borderRadius: '10px',
            fontWeight: 600,
            fontSize: '0.875rem',
            background: t.type === 'error' ? '#ef4444' : t.type === 'warning' ? '#f59e0b' : '#10b981',
            color: '#fff',
            boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
            animation: 'slideUp 0.25s ease',
            maxWidth: '320px'
          }}>
            {t.message}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  )
}

export const useApp = () => useContext(AppContext)
