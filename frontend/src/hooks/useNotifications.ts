import { useState, useCallback } from 'react'
import { notificationService } from '@/services/notificationService'
import type { Notification } from '@/types'

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)

  const fetchNotifications = useCallback(async (params?: { household?: number; is_read?: boolean }) => {
    setIsLoading(true)
    try {
      const data = await notificationService.getAll(params)
      setNotifications(data.results)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const fetchUnreadCount = useCallback(async () => {
    try {
      const data = await notificationService.getUnreadCount()
      setUnreadCount(data.unread)
    } catch {
      setUnreadCount(0)
    }
  }, [])

  const markAsRead = useCallback(async (id: number) => {
    await notificationService.markAsRead(id)
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
    setUnreadCount(prev => Math.max(0, prev - 1))
  }, [])

  const markAllAsRead = useCallback(async () => {
    await notificationService.markAllAsRead()
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
    setUnreadCount(0)
  }, [])

  const deleteNotification = useCallback((id: number) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
  }, [])

  return {
    notifications, unreadCount, isLoading,
    fetchNotifications, fetchUnreadCount,
    markAsRead, markAllAsRead, deleteNotification
  }
}
