import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useHousehold } from '@/contexts/HouseholdContext'
import { useTheme } from '@/contexts/ThemeContext'
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications'
import styles from './AppLayout.module.css'
import { useState, useEffect, useRef } from 'react'

const LogoSvg = () => (
  <svg className={styles.logoMark} viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect width="44" height="44" rx="12" fill="url(#logoGrad)" />
    <path d="M12 22.2 22 13.8l10 8.4v9.2a2.4 2.4 0 0 1-2.4 2.4H14.4a2.4 2.4 0 0 1-2.4-2.4v-9.2Z" stroke="white" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M18.8 33.8v-8.6h6.4v8.6" stroke="white" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
    <defs>
      <linearGradient id="logoGrad" x1="6" y1="5" x2="39" y2="39" gradientUnits="userSpaceOnUse">
        <stop stopColor="var(--color-primary-light)"/>
        <stop offset="0.55" stopColor="var(--color-primary)"/>
        <stop offset="1" stopColor="var(--color-accent)"/>
      </linearGradient>
    </defs>
  </svg>
)

const icons = {
  dashboard: <><path d="M4 13h7V4H4v9Z" /><path d="M13 20h7V11h-7v9Z" /><path d="M4 20h7v-5H4v5Z" /><path d="M13 9h7V4h-7v5Z" /></>,
  tasks: <><path d="m5 12 3 3 6-7" /><path d="M4 5h16" /><path d="M4 19h16" /></>,
  calendar: <><path d="M7 3v4" /><path d="M17 3v4" /><path d="M4 9h16" /><path d="M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" /></>,
  budget: <><path d="M4 7h16v10H4z" /><path d="M7 11h.01" /><path d="M17 13a3 3 0 0 1-3 3" /><path d="M10 12a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z" /></>,
  accounts: <><path d="M3 9h18L12 4 3 9Z" /><path d="M5 9v9" /><path d="M9 9v9" /><path d="M15 9v9" /><path d="M19 9v9" /><path d="M4 20h16" /></>,
  receipts: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6" /><path d="M9 12h6" /><path d="M9 16h3" /></>,
  notifications: <><path d="M18 9a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" /><path d="M10 21a2 2 0 0 0 4 0" /></>,
  members: <><path d="M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" /><path d="M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" /><path d="M21 20v-2a4 4 0 0 0-3-3.87" /><path d="M16 4.13a3 3 0 0 1 0 5.74" /></>,
  settings: <><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" /><path d="M19.4 15a1.8 1.8 0 0 0 .36 1.98l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.8 1.8 0 0 0-1.98-.36 1.8 1.8 0 0 0-1.08 1.65V21a2 2 0 1 1-4 0v-.09a1.8 1.8 0 0 0-1.18-1.65 1.8 1.8 0 0 0-1.98.36l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.8 1.8 0 0 0 4.6 15a1.8 1.8 0 0 0-1.65-1.08H3a2 2 0 1 1 0-4h.09A1.8 1.8 0 0 0 4.74 8.7a1.8 1.8 0 0 0-.36-1.98l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.8 1.8 0 0 0 1.98.36H9.3A1.8 1.8 0 0 0 10.38 2.6V2a2 2 0 1 1 4 0v.09a1.8 1.8 0 0 0 1.08 1.65 1.8 1.8 0 0 0 1.98-.36l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.8 1.8 0 0 0-.36 1.98v.11a1.8 1.8 0 0 0 1.65 1.08H22a2 2 0 1 1 0 4h-.09A1.8 1.8 0 0 0 19.4 15Z" /></>,
  admin: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-5" /></>,
  mail: <><path d="M4 6h16v12H4z" /><path d="m4 7 8 6 8-6" /></>,
  bell: <><path d="M18 9a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" /><path d="M10 21a2 2 0 0 0 4 0" /></>,
  menu: <><path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" /></>,
  close: <><path d="m6 6 12 12" /><path d="M18 6 6 18" /></>,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  sun: <><path d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z" /><path d="M12 1v2" /><path d="M12 21v2" /><path d="m4.22 4.22 1.42 1.42" /><path d="m18.36 18.36 1.42 1.42" /><path d="M1 12h2" /><path d="M21 12h2" /><path d="m4.22 19.78 1.42-1.42" /><path d="m18.36 5.64 1.42-1.42" /></>,
  moon: <path d="M21 12.79A8.5 8.5 0 1 1 11.21 3 6.5 6.5 0 0 0 21 12.79Z" />,
  user: <><path d="M20 21a8 8 0 0 0-16 0" /><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>,
}

type IconName = keyof typeof icons

const Icon = ({ name }: { name: IconName }) => (
  <svg className={styles.iconSvg} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {icons[name]}
  </svg>
)

const navItems = [
  { to: '/', icon: 'dashboard', label: 'Dashboard' },
  { to: '/tasks', icon: 'tasks', label: 'Tasks' },
  { to: '/calendar', icon: 'calendar', label: 'Calendar' },
  { to: '/budget', icon: 'budget', label: 'Budget' },
  { to: '/budget/accounts', icon: 'accounts', label: 'Accounts' },
  { to: '/receipts', icon: 'receipts', label: 'Receipts' },
  { to: '/notifications', icon: 'notifications', label: 'Notifications' },
  { to: '/household/members', icon: 'members', label: 'Members' },
  { to: '/household/settings', icon: 'settings', label: 'Settings' },
] satisfies Array<{ to: string; icon: IconName; label: string }>

const adminNavItems = [
  { to: '/admin/dashboard-users', icon: 'admin', label: 'Dashboard Users' },
] satisfies Array<{ to: string; icon: IconName; label: string }>

export function AppLayout() {
  const { user, logout } = useAuth()
  const { currentHousehold, households, setCurrentHousehold, fetchHouseholds } = useHousehold()
  const { theme, toggleTheme } = useTheme()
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

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false)
        setShowUserMenu(false)
        setShowHouseholdMenu(false)
      }
    }
    document.addEventListener('keydown', handleEscape)
    document.body.style.overflow = sidebarOpen ? 'hidden' : ''
    return () => {
      document.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = ''
    }
  }, [sidebarOpen])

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
        aria-label="Main navigation"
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
            <Icon name="close" />
          </button>
        </div>

        {households.length > 0 && (
          <div className={styles.householdSelector} ref={householdRef}>
            <button
              className={styles.householdButton}
              onClick={() => setShowHouseholdMenu(!showHouseholdMenu)}
              aria-expanded={showHouseholdMenu}
              style={{ borderColor: currentHousehold?.color || 'var(--color-primary)' }}
            >
              <span className={styles.householdDot} style={{ background: currentHousehold?.color || 'var(--color-primary)' }} />
              <span className={styles.householdName}>{currentHousehold?.name || 'Select Household'}</span>
              <span className={styles.householdArrow}><Icon name="chevronDown" /></span>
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
              <span className={styles.navIcon}><Icon name={item.icon} /></span>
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
                  <span className={styles.navIcon}><Icon name={item.icon} /></span>
                  <span className={styles.navLabel}>{item.label}</span>
                </NavLink>
              ))}
            </>
          )}
        </nav>
      </aside>

      {sidebarOpen && (
        <button
          type="button"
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
              <Icon name="menu" />
            </button>
            {currentHousehold && (
              <div className={styles.headerHousehold} style={{ color: currentHousehold.color }}>
                {currentHousehold.name}
              </div>
            )}
          </div>
          <div className={styles.headerRight}>
            <button
              type="button"
              className={styles.headerButton}
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={theme === 'dark'}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            <NavLink to="/notifications/reminders/new" className={`${styles.headerButton} ${styles.reminderButton}`} title="Send Reminder">
              <Icon name="mail" />
            </NavLink>
            <NavLink to="/notifications" className={styles.headerButton} title="Notifications">
              <Icon name="bell" />
              {unreadCount > 0 && <span className={styles.notificationDot} />}
            </NavLink>
            <div className={styles.userMenu} ref={userMenuRef}>
              <button className={styles.userButton} onClick={() => setShowUserMenu(!showUserMenu)} aria-expanded={showUserMenu}>
                <div className={styles.avatar}>{user?.first_name?.[0] || user?.username?.[0] || 'U'}</div>
                <span className={styles.userName}>{user?.full_name || user?.username}</span>
                <span className={styles.dropdownArrow}><Icon name="chevronDown" /></span>
              </button>
              {showUserMenu && (
                <div className={styles.userDropdown}>
                  <NavLink to="/profile" className={styles.userDropdownItem} onClick={() => setShowUserMenu(false)}>
                    <Icon name="user" /> Profile
                  </NavLink>
                  <button className={styles.userDropdownItem} onClick={handleLogout}>
                    <Icon name="logout" /> Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className={styles.content}>
          <Outlet />
        </main>

        <nav className={styles.mobileNav} aria-label="Mobile navigation">
          {navItems.slice(0, 4).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `${styles.mobileNavItem} ${isActive ? styles.mobileNavItemActive : ''}`}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
          <button type="button" className={styles.mobileNavItem} onClick={() => setSidebarOpen(true)}>
            <span className={styles.mobileMoreIcon}>
              <Icon name="menu" />
              {unreadCount > 0 && <span className={styles.mobileBadge}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </span>
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  )
}
