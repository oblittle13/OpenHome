import api from './api'
import type { Task, TaskComment, RecurringRule, PaginatedResponse } from '@/types'

export interface TaskFilters {
  household?: number
  status?: string
  priority?: string
  assigned_to?: number
  due_date_from?: string
  due_date_to?: string
  overdue?: boolean
  search?: string
}

export const taskService = {
  getAll: async (params?: TaskFilters) => {
    const response = await api.get<PaginatedResponse<Task>>('/tasks/tasks/', { params })
    return response.data
  },

  getById: async (id: number) => {
    const response = await api.get<Task>(`/tasks/tasks/${id}/`)
    return response.data
  },

  create: async (data: Partial<Task> & { create_recurring?: boolean; recurring_data?: Partial<RecurringRule> }) => {
    const response = await api.post<Task>('/tasks/tasks/', data)
    return response.data
  },

  update: async (id: number, data: Partial<Task>) => {
    const response = await api.patch<Task>(`/tasks/tasks/${id}/`, data)
    return response.data
  },

  delete: async (id: number) => {
    await api.delete(`/tasks/tasks/${id}/`)
  },

  complete: async (id: number) => {
    const response = await api.post<Task>(`/tasks/tasks/${id}/complete/`)
    return response.data
  },

  reopen: async (id: number) => {
    const response = await api.post<Task>(`/tasks/tasks/${id}/reopen/`)
    return response.data
  },

  getDueToday: async (params?: { household?: number }) => {
    const response = await api.get<PaginatedResponse<Task>>('/tasks/tasks/due_today/', { params })
    return response.data
  },

  getOverdue: async (params?: { household?: number }) => {
    const response = await api.get<PaginatedResponse<Task>>('/tasks/tasks/overdue/', { params })
    return response.data
  },

  getUpcoming: async (days = 7, params?: { household?: number }) => {
    const response = await api.get<PaginatedResponse<Task>>('/tasks/tasks/upcoming/', { params: { ...params, days } })
    return response.data
  },

  addComment: async (taskId: number, content: string) => {
    const response = await api.post<TaskComment>(`/tasks/tasks/${taskId}/add_comment/`, { content })
    return response.data
  },

  getComments: async (taskId: number) => {
    const response = await api.get<TaskComment[]>(`/tasks/tasks/${taskId}/comments/`)
    return response.data
  },

  getRecurringRules: async (params?: { household?: number }) => {
    const response = await api.get<PaginatedResponse<RecurringRule>>('/tasks/recurring-rules/', { params })
    return response.data
  },

  createRecurringRule: async (data: Partial<RecurringRule>) => {
    const response = await api.post<RecurringRule>('/tasks/recurring-rules/', data)
    return response.data
  },

  generateRecurringInstances: async (ruleId: number) => {
    const response = await api.post<{ generated: number }>(`/tasks/recurring-rules/${ruleId}/generate_instances/`)
    return response.data
  },

  pauseRecurringRule: async (ruleId: number) => {
    const response = await api.post<RecurringRule>(`/tasks/recurring-rules/${ruleId}/pause/`)
    return response.data
  },

  resumeRecurringRule: async (ruleId: number) => {
    const response = await api.post<RecurringRule>(`/tasks/recurring-rules/${ruleId}/resume/`)
    return response.data
  },
}
