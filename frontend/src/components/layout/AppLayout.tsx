import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useHousehold } from '@/contexts/HouseholdContext'
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications'
import styles from './AppLayout.module.css'
import { useState, useEffect, useRef } from 'react'

const LogoSvg = () => (
  <svg width="32" height="32" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="50" cy="40" rx="28" ry="24" fill="url(#logoGrad)"/>
    <circle cx="40" cy="36" r="5" fill="white"/>
    <circle cx="60" cy="36" r="5" fill="white"/>
    <circle cx="40" cy="36" r="2.5" fill="#1E1B4B"/>
    <circle cx="60" cy="36" r="2.5" fill="#1E1B4B"/>
    <ellipse cx="50" cy="45" rx="6" ry="4" fill="#A78BFA"/>
    <path d="M22 42 Q15 55 18 68 Q20 72 23 68 Q25 58 28 50" fill="url(#logoGrad)" opacity="0.9"/>
    <path d="M32 48 Q20 58 22 72 Q24 76 27 72 Q28 62 36 54" fill="url(#logoGrad)" opacity="0.9"/>
    <path d="M68 54 Q80 64 78 72 Q76 76 73 72 Q72 62 64 48" fill="url(#logoGrad)" opacity="0.9"/>
    <path d="M78 42 Q85 55 82 68 Q80 72 77 68 Q75 58 72 50" fill="url(#logoGrad)" opacity="0.9"/>
    <path d="M18 46 Q8 58 12 68 Q14 72 17 68 Q20 55 26 46" fill="url(#logoGrad)" opacity="0.85"/>
    <path d="M82 46 Q92 58 88 68 Q86 72 83 68 Q80 55 74 46" fill="url(#logoGrad)" opacity="0.85"/>
    <defs>
      <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#8B5CF6"/>
        <stop offset="100%" stopColor="#6366F1"/>
      </linearGradient>
    </defs>
  </svg>
)

const navItems = [
  { to: '/', icon: '📊', label: 'Dashboard' },
  { to: '/tasks', icon: '✓', label: 'Tasks' },
  { to: '/calendar', icon: '📅', label: 'Calendar' },
  { to: '/budget', icon: '💰', label: 'Budget' },
  { to: '/budget/accounts', icon: '🏦', label: 'Accounts' },
  { to: '/receipts', icon: '🧾', label: 'Receipts' },
  { to: '/notifications', icon: '🔔', label: 'Notifications' },
  { to: '/household/members', icon: '👥', label: 'Members' },
  { to: '/household/settings', icon: '⚙️', label: 'Settings' },
]

const adminNavItems = [
  { to: '/admin/dashboard-users', icon: '🛡️', label: 'Dashboard Users' },
]

export function AppLayout() {
  const { user, logout } = useAuth()
  const { currentHousehold, households, setCurrentHousehold, fetchHouseholds } = useHousehold()
  const { count: unreadCount } = useUnreadNotifications()
  const navigate = useNavigate()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showHouseholdMenu, setShowHouseholdMenu] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const householdRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchHouseholds()
  }, [fetchHouseholds])

  useEffect(() => {
    if (households.length > 0 && !currentHousehold) {
      setCurrentHousehold(households[0])
    }
  }, [households, currentHousehold, setCurrentHousehold])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false)
      }
      if (householdRef.current && !householdRef.current.contains(e.target as Node)) {
        setShowHouseholdMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = async () => {
    setShowUserMenu(false)
    await logout()
    navigate('/login')
  }

  const handleNavClick = () => {
    if (window.innerWidth < 768) {
      setSidebarOpen(false)
    }
  }

  return (
    <div className={styles.layout}>
      <aside
        ref={sidebarRef}
        className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''}`}
        aria-hidden={!sidebarOpen && window.innerWidth < 768}
      >
        <div className={styles.sidebarHeader}>
          <div className={styles.logo}>
            <LogoSvg />
            <span className={styles.logoText}>OpenHome</span>
          </div>
          <button
            className={styles.closeBtn}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            ✕
          </button>
        </div>

        {households.length > 0 && (
          <div className={styles.householdSelector} ref={householdRef}>
            <button
              className={styles.householdButton}
              onClick={() => setShowHouseholdMenu(!showHouseholdMenu)}
              style={{ borderColor: currentHousehold?.color || 'var(--color-primary)' }}
            >
              <span className={styles.householdDot} style={{ background: currentHousehold?.color || 'var(--color-primary)' }} />
              <span className={styles.householdName}>{currentHousehold?.name || 'Select Household'}</span>
              <span className={styles.householdArrow}>▼</span>
            </button>
            {showHouseholdMenu && (
              <div className={styles.dropdown}>
                {households.map(h => (
                  <button
                    key={h.id}
                    className={styles.dropdownItem}
                    onClick={() => { setCurrentHousehold(h); setShowHouseholdMenu(false) }}
                  >
                    <span className={styles.householdDot} style={{ background: h.color }} />
                    {h.name}
                  </button>
                ))}
                <button className={styles.dropdownItem} onClick={() => { navigate('/household/settings'); setShowHouseholdMenu(false) }}>
                  + Create Household
                </button>
              </div>
            )}
          </div>
        )}

        <nav className={styles.nav}>
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `${styles.navItem} ${isActive ? styles.navItemActive : ''}`}
              onClick={handleNavClick}
            >
              <span className={styles.navIcon}>{item.icon}</span>
              <span className={styles.navLabel}>{item.label}</span>
              {item.to === '/notifications' && unreadCount > 0 && (
                <span className={styles.badge}>{unreadCount > 99 ? '99+' : unreadCount}</span>
              )}
            </NavLink>
          ))}
          {user?.is_superuser && (
            <>
              <div className={styles.navDivider} />
              {adminNavItems.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `${styles.navItem} ${isActive ? styles.navItemActive : ''}`}
                  onClick={handleNavClick}
                >
                  <span className={styles.navIcon}>{item.icon}</span>
                  <span className={styles.navLabel}>{item.label}</span>
                </NavLink>
              ))}
            </>
          )}
        </nav>
      </aside>

      {sidebarOpen && (
        <div
          className={styles.overlay}
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        />
      )}

      <div className={styles.main}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <button
              className={styles.menuBtn}
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              ☰
            </button>
            {currentHousehold && (
              <div className={styles.headerHousehold} style={{ color: currentHousehold.color }}>
                {currentHousehold.name}
              </div>
            )}
          </div>
          <div className={styles.headerRight}>
            <NavLink to="/notifications/reminders/new" className={styles.headerButton} title="Send Reminder">
              ✉️
            </NavLink>
            <NavLink to="/notifications" className={styles.headerButton} title="Notifications">
              🔔
              {unreadCount > 0 && <span className={styles.notificationDot} />}
            </NavLink>
            <div className={styles.userMenu} ref={userMenuRef}>
              <button className={styles.userButton} onClick={() => setShowUserMenu(!showUserMenu)}>
                <div className={styles.avatar}>{user?.first_name?.[0] || user?.username?.[0] || 'U'}</div>
                <span className={styles.userName}>{user?.full_name || user?.username}</span>
                <span className={styles.dropdownArrow}>▼</span>
              </button>
              {showUserMenu && (
                <div className={styles.userDropdown}>
                  <NavLink to="/profile" className={styles.userDropdownItem} onClick={() => setShowUserMenu(false)}>
                    👤 Profile
                  </NavLink>
                  <button className={styles.userDropdownItem} onClick={handleLogout}>
                    🚪 Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}