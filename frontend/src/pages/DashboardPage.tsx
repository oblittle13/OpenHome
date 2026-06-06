import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useHousehold } from '@/contexts/HouseholdContext'
import { taskService } from '@/services/taskService'
import { calendarService } from '@/services/calendarService'
import { budgetService } from '@/services/budgetService'
import { receiptService } from '@/services/receiptService'
import { notificationService } from '@/services/notificationService'
import { format, isToday } from 'date-fns'
import type { Task, CalendarEvent, Notification } from '@/types'
import toast from 'react-hot-toast'
import styles from './DashboardPage.module.css'

export function DashboardPage() {
  const { currentHousehold } = useHousehold()
  const navigate = useNavigate()
  const [tasks, setTasks] = useState<Task[]>([])
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [summary, setSummary] = useState<{ monthly: string; annual: string; total: string; count: number } | null>(null)
  const [budgetPercent, setBudgetPercent] = useState(0)
  const [budgetSpent, setBudgetSpent] = useState('0')
  const [budgetTotal, setBudgetTotal] = useState('0')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!currentHousehold) return
    const fetchData = async () => {
      setIsLoading(true)
      setTasks([])
      setEvents([])
      setNotifications([])
      try {
        const [tasksData, eventsData, notifData, receiptTotals, budgetData] = await Promise.allSettled([
          Promise.all([
            taskService.getDueToday({ household: currentHousehold.id }),
            taskService.getOverdue({ household: currentHousehold.id }),
            taskService.getUpcoming(7, { household: currentHousehold.id }),
          ]),
          calendarService.getWeek(new Date().toISOString().split('T')[0], currentHousehold.id),
          notificationService.getUnread(),
          receiptService.getTotals(currentHousehold.id).catch(() => null),
          budgetService.getSummary(currentHousehold.id).catch(() => null),
        ])

        if (tasksData.status === 'fulfilled') {
          const uniqueTasks = new Map(
            tasksData.value.flatMap(result => result.results).map(task => [task.id, task]),
          )
          setTasks(Array.from(uniqueTasks.values()))
        }
        if (eventsData.status === 'fulfilled') setEvents(eventsData.value)
        if (notifData.status === 'fulfilled') {
          setNotifications(notifData.value.filter(notification => notification.household === currentHousehold.id))
        }
        if (receiptTotals.status === 'fulfilled' && receiptTotals.value) setSummary(receiptTotals.value)
        if (budgetData.status === 'fulfilled' && budgetData.value) {
          setBudgetPercent(budgetData.value.percent_used)
          setBudgetSpent(budgetData.value.total_spending)
          setBudgetTotal(budgetData.value.total_budget)
        }
        if (tasksData.status === 'rejected' || eventsData.status === 'rejected' || budgetData.status === 'rejected') {
          toast.error('Some dashboard data could not be loaded')
        }
      } catch {
        toast.error('Failed to load dashboard')
      } finally {
        setIsLoading(false)
      }
    }
    fetchData()
  }, [currentHousehold])

  const overdueTasks = tasks.filter(t => t.is_overdue)
  const dueTodayTasks = tasks.filter(t => t.due_date && isToday(new Date(t.due_date)) && !t.is_completed)
  const quickActions = [
    { label: 'Create Task', icon: '+', action: () => navigate('/tasks/new') },
    { label: 'Create Event', icon: '+', action: () => navigate('/calendar?new=1') },
    { label: 'Add Receipt', icon: '+', action: () => navigate('/receipts/new') },
    { label: 'Send Reminder', icon: '+', action: () => navigate('/notifications/reminders/new') },
  ]

  if (!currentHousehold) {
    return (
      <div className={styles.empty}>
        <h2>Welcome to OpenHome</h2>
        <p>Create or join a household to get started.</p>
        <button className={styles.createButton} onClick={() => navigate('/household/settings')}>
          Create Household
        </button>
      </div>
    )
  }

  if (isLoading) {
    return <div className={styles.loading}>Loading your household dashboard...</div>
  }

  return (
    <div className={styles.dashboard}>
      <div className={styles.header}>
        <h1>Dashboard</h1>
        <p className={styles.subtitle}>Welcome back! Here's what's happening in {currentHousehold.name}.</p>
      </div>

      <div className={styles.quickActions}>
        {quickActions.map(action => (
          <button key={action.label} className={styles.quickAction} onClick={action.action}>
            <span className={styles.quickIcon}>{action.icon}</span>
            <span>{action.label}</span>
          </button>
        ))}
      </div>

      <div className={styles.grid}>
        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Tasks Due Today</h2>
          {dueTodayTasks.length === 0 ? (
            <div className={styles.emptyState}>No tasks due today</div>
          ) : (
            <div className={styles.taskList}>
              {dueTodayTasks.map(task => (
                <button key={task.id} className={styles.taskCard} onClick={() => navigate(`/tasks/${task.id}`)}>
                  <div className={styles.taskInfo}>
                    <span className={styles.taskTitle}>{task.title}</span>
                    <span className={`${styles.priority} ${styles[task.priority]}`}>{task.priority}</span>
                  </div>
                  {task.due_date && <span className={styles.taskTime}>{format(new Date(task.due_date), 'h:mm a')}</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Overdue Tasks</h2>
          {overdueTasks.length === 0 ? (
            <div className={styles.emptyState}>No overdue tasks</div>
          ) : (
            <div className={styles.taskList}>
              {overdueTasks.map(task => (
                <button key={task.id} className={`${styles.taskCard} ${styles.overdue}`} onClick={() => navigate(`/tasks/${task.id}`)}>
                  <div className={styles.taskInfo}>
                    <span className={styles.taskTitle}>{task.title}</span>
                    <span className={`${styles.priority} ${styles[task.priority]}`}>{task.priority}</span>
                  </div>
                  {task.due_date && <span className={styles.taskTime}>{format(new Date(task.due_date), 'MMM d')}</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Upcoming Events</h2>
          {events.length === 0 ? (
            <div className={styles.emptyState}>No upcoming events this week</div>
          ) : (
            <div className={styles.eventList}>
              {events.slice(0, 5).map(event => (
                <button key={event.id} className={styles.eventCard} style={{ borderLeftColor: event.color }} onClick={() => navigate('/calendar')}>
                  <div className={styles.eventInfo}>
                    <span className={styles.eventTitle}>{event.title}</span>
                    <span className={styles.eventTime}>{format(new Date(event.start_time), 'MMM d, h:mm a')}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Budget Overview</h2>
          <div className={styles.budgetCard}>
            <div className={styles.budgetHeader}>
              <span className={styles.budgetLabel}>Monthly Spending</span>
              <span className={styles.budgetAmount}>${parseFloat(budgetSpent).toFixed(2)} <span className={styles.budgetTotal}>of ${parseFloat(budgetTotal).toFixed(2)}</span></span>
            </div>
            <div className={styles.progressBar}>
              <div className={styles.progressFill} style={{ width: `${Math.min(budgetPercent, 100)}%`, background: budgetPercent > 90 ? 'var(--color-error)' : budgetPercent > 70 ? 'var(--color-warning)' : 'var(--color-success)' }} />
            </div>
            <span className={styles.budgetPercent}>{budgetPercent.toFixed(0)}% used</span>
          </div>
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Recent Receipts</h2>
          {summary && summary.count > 0 ? (
            <div className={styles.receiptSummary}>
              <div className={styles.receiptStat}>
                <span className={styles.receiptValue}>{summary.count}</span>
                <span className={styles.receiptLabel}>Total Receipts</span>
              </div>
              <div className={styles.receiptStat}>
                <span className={styles.receiptValue}>${parseFloat(summary.monthly).toFixed(2)}</span>
                <span className={styles.receiptLabel}>This Month</span>
              </div>
              <div className={styles.receiptStat}>
                <span className={styles.receiptValue}>${parseFloat(summary.annual).toFixed(2)}</span>
                <span className={styles.receiptLabel}>This Year</span>
              </div>
            </div>
          ) : (
            <div className={styles.emptyState}>No receipts yet</div>
          )}
        </div>

        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>Notifications</h2>
          {notifications.length === 0 ? (
            <div className={styles.emptyState}>No unread notifications</div>
          ) : (
            <div className={styles.notifList}>
              {notifications.slice(0, 5).map(notif => (
                <button key={notif.id} className={styles.notifCard} onClick={() => navigate('/notifications')}>
                  <span className={styles.notifTitle}>{notif.title}</span>
                  <span className={styles.notifTime}>{format(new Date(notif.created_at), 'MMM d')}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
