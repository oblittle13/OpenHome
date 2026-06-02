import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { notificationService } from '@/services/notificationService'
import { formatDistanceToNow } from 'date-fns'
import type { Notification } from '@/types'
import styles from './NotificationsPage.module.css'

export function NotificationsPage() {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const fetch = async () => {
      setIsLoading(true)
      try { const data = await notificationService.getAll(); setNotifications(data.results) } finally { setIsLoading(false) }
    }
    fetch()
  }, [])

  const handleMarkRead = async (id: number) => {
    try {
      const updated = await notificationService.markAsRead(id)
      setNotifications(prev => prev.map(n => n.id === id ? updated : n))
    } catch {}
  }

  const handleMarkAll = async () => {
    try {
      await notificationService.markAllAsRead()
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    } catch {}
  }

  const getTypeLabel = (type: string) => {
    if (type.includes('task')) return 'TASK'
    if (type.includes('event')) return 'EVENT'
    if (type.includes('reminder')) return 'REM'
    if (type.includes('budget')) return 'BUD'
    if (type.includes('receipt')) return 'RCT'
    if (type.includes('member')) return 'MEM'
    return 'INFO'
  }

  if (isLoading) return <div className={styles.loading}>Loading...</div>

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Notifications</h1>
        <button className={styles.markAllBtn} onClick={handleMarkAll}>Mark all as read</button>
      </div>
      {notifications.length === 0 ? (
        <div className={styles.empty}>No notifications</div>
      ) : (
        <div className={styles.list}>
          {notifications.map(n => (
            <div key={n.id} className={`${styles.card} ${!n.is_read ? styles.unread : ''}`} onClick={() => handleMarkRead(n.id)}>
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
