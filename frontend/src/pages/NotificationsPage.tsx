import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { notificationService } from '@/services/notificationService'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'
import type { Notification } from '@/types'
import styles from './NotificationsPage.module.css'

export function NotificationsPage() {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'unread'>('all')

  useEffect(() => {
    const fetch = async () => {
      setIsLoading(true)
      try {
        const data = await notificationService.getAll()
        setNotifications(data.results)
      } catch {
        toast.error('Failed to load notifications')
      } finally {
        setIsLoading(false)
      }
    }
    fetch()
  }, [])

  const handleNotification = async (notification: Notification) => {
    try {
      if (!notification.is_read) {
        const updated = await notificationService.markAsRead(notification.id)
        setNotifications(prev => prev.map(n => n.id === notification.id ? updated : n))
        window.dispatchEvent(new Event('notifications:changed'))
      }
      const destination = notification.link?.startsWith('/') ? notification.link : getNotificationLink(notification)
      if (destination) navigate(destination)
    } catch {
      toast.error('Failed to update notification')
    }
  }

  const handleMarkAll = async () => {
    try {
      await notificationService.markAllAsRead()
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
      window.dispatchEvent(new Event('notifications:changed'))
    } catch {
      toast.error('Failed to mark notifications as read')
    }
  }

  const handleClearRead = async () => {
    try {
      await notificationService.clearAll()
      setNotifications(prev => prev.filter(n => !n.is_read))
      toast.success('Read notifications cleared')
    } catch {
      toast.error('Failed to clear notifications')
    }
  }

  const getTypeLabel = (type: string) => {
    if (type === 'comment_mention') return '@'
    if (type === 'comment_reply') return '↩'
    if (type.includes('task')) return 'TASK'
    if (type.includes('event')) return 'EVENT'
    if (type.includes('reminder')) return 'REM'
    if (type.includes('budget')) return 'BUD'
    if (type.includes('receipt')) return 'RCT'
    if (type.includes('member')) return 'MEM'
    if (type.includes('comment')) return '@'
    return 'INFO'
  }

  const getNotificationLink = (notification: Notification) => {
    if (notification.related_task) return `/tasks/${notification.related_task}`
    if (notification.related_event) return '/calendar'
    if (notification.related_category) return '/budget/categories'
    return ''
  }

  if (isLoading) return <div className={styles.loading}>Loading...</div>

  const visibleNotifications = filter === 'unread' ? notifications.filter(n => !n.is_read) : notifications
  const hasUnread = notifications.some(n => !n.is_read)
  const hasRead = notifications.some(n => n.is_read)

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Notifications</h1>
        <div className={styles.headerActions}>
          <button className={styles.secondaryBtn} onClick={handleClearRead} disabled={!hasRead}>Clear read</button>
          <button className={styles.markAllBtn} onClick={handleMarkAll} disabled={!hasUnread}>Mark all as read</button>
        </div>
      </div>
      <div className={styles.filters} aria-label="Notification filters">
        <button className={filter === 'all' ? styles.filterActive : ''} onClick={() => setFilter('all')}>
          All <span>{notifications.length}</span>
        </button>
        <button className={filter === 'unread' ? styles.filterActive : ''} onClick={() => setFilter('unread')}>
          Unread <span>{notifications.filter(n => !n.is_read).length}</span>
        </button>
      </div>
      {visibleNotifications.length === 0 ? (
        <div className={styles.empty}>{filter === 'unread' ? 'You are all caught up' : 'No notifications'}</div>
      ) : (
        <div className={styles.list}>
          {visibleNotifications.map(n => (
            <div
              key={n.id}
              className={`${styles.card} ${!n.is_read ? styles.unread : ''}`}
              onClick={() => handleNotification(n)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  handleNotification(n)
                }
              }}
              role="button"
              tabIndex={0}
            >
              <span className={styles.icon}>{getTypeLabel(n.notification_type)}</span>
              <div className={styles.content}>
                <span className={styles.title}>{n.title}</span>
                <span className={styles.message}>{n.message}</span>
                <span className={styles.time}>{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}</span>
              </div>
              {!n.is_read && <span className={styles.dot} />}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
