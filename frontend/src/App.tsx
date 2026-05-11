import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import { AppLayout } from './components/layout/AppLayout'
import { LoginPage } from './pages/LoginPage'
import { RegisterPage } from './pages/RegisterPage'
import { DashboardPage } from './pages/DashboardPage'
import { TasksPage } from './pages/TasksPage'
import { TaskDetailPage } from './pages/TaskDetailPage'
import { TaskCreatePage } from './pages/TaskCreatePage'
import { CalendarPage } from './pages/CalendarPage'
import { BudgetPage } from './pages/BudgetPage'
import { BudgetCategoriesPage } from './pages/BudgetCategoriesPage'
import { AccountsPage } from './pages/AccountsPage'
import { ReceiptsPage } from './pages/ReceiptsPage'
import { ReceiptDetailPage } from './pages/ReceiptDetailPage'
import { ReceiptCreatePage } from './pages/ReceiptCreatePage'
import { NotificationsPage } from './pages/NotificationsPage'
import { HouseholdMembersPage } from './pages/HouseholdMembersPage'
import { HouseholdSettingsPage } from './pages/HouseholdSettingsPage'
import { ProfilePage } from './pages/ProfilePage'
import { SendReminderPage } from './pages/SendReminderPage'
import { DashboardUsersPage } from './pages/DashboardUsersPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <div className="animate-pulse" style={{ color: 'var(--color-primary)', fontSize: '1.5rem' }}>
          Loading...
        </div>
      </div>
    )
  }
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

function SuperuserRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth()
  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <div className="animate-pulse" style={{ color: 'var(--color-primary)', fontSize: '1.5rem' }}>
          Loading...
        </div>
      </div>
    )
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (!user?.is_superuser) return <Navigate to="/" replace />
  return <>{children}</>
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  if (isLoading) return null
  return !isAuthenticated ? <>{children}</> : <Navigate to="/" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
      <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route index element={<DashboardPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="tasks/new" element={<TaskCreatePage />} />
        <Route path="tasks/:id" element={<TaskDetailPage />} />
        <Route path="tasks/:id/edit" element={<TaskCreatePage />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="budget" element={<BudgetPage />} />
        <Route path="budget/categories" element={<BudgetCategoriesPage />} />
        <Route path="budget/accounts" element={<AccountsPage />} />
        <Route path="receipts" element={<ReceiptsPage />} />
        <Route path="receipts/new" element={<ReceiptCreatePage />} />
        <Route path="receipts/:id" element={<ReceiptDetailPage />} />
        <Route path="receipts/:id/edit" element={<ReceiptCreatePage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="notifications/reminders/new" element={<SendReminderPage />} />
        <Route path="household/members" element={<HouseholdMembersPage />} />
        <Route path="household/settings" element={<HouseholdSettingsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="admin/dashboard-users" element={<SuperuserRoute><DashboardUsersPage /></SuperuserRoute>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}