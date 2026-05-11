import api from './api'
import type { Notification, Reminder, PaginatedResponse } from '@/types'

export interface NotificationFilters {
  household?: number
  is_read?: boolean
  notification_type?: string
}

export const notificationService = {
  getAll: async (params?: NotificationFilters) => {
    const response = await api.get<PaginatedResponse<Notification>>('/notifications/notifications/', { params })
    return response.data
  },

  getById: async (id: number) => {
    const response = await api.get<Notification>(`/notifications/notifications/${id}/`)
    return response.data
  },

  getUnread: async () => {
    const response = await api.get<Notification[]>('/notifications/notifications/unread/')
    return response.data
  },

  getUnreadCount: async () => {
    const response = await api.get<{ unread: number }>('/notifications/notifications/unread_count/')
    return response.data
  },

  markAsRead: async (id: number) => {
    const response = await api.post<Notification>(`/notifications/notifications/${id}/mark_read/`)
    return response.data
  },

  markAllAsRead: async () => {
    const response = await api.post('/notifications/notifications/mark_all_read/')
    return response.data
  },

  bulkMarkAsRead: async (ids: number[]) => {
    const response = await api.post('/notifications/notifications/bulk_mark_read/', { notification_ids: ids })
    return response.data
  },

  clearAll: async () => {
    const response = await api.delete('/notifications/notifications/clear_all/')
    return response.data
  },

  sendReminder: async (data: { household: number; recipient_ids: number[]; message: string; related_task_id?: number; related_event_id?: number; related_receipt_id?: number; scheduled_for?: string }) => {
    const response = await api.post<Reminder>('/notifications/reminders/', data)
    return response.data
  },

  getReminders: async (household?: number) => {
    const response = await api.get<Reminder[]>('/notifications/reminders/', { params: { household } })
    return response.data
  },

  cancelReminder: async (id: number) => {
    const response = await api.post<Reminder>(`/notifications/reminders/${id}/cancel/`)
    return response.data
  },
}