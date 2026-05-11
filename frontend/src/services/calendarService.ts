import api from './api'
import type { CalendarEvent, PaginatedResponse } from '@/types'

export interface CalendarFilters {
  household?: number
  assigned_to?: number
  start_after?: string
  end_before?: string
  date?: string
}

export const calendarService = {
  getAll: async (params?: CalendarFilters) => {
    const response = await api.get<PaginatedResponse<CalendarEvent>>('/calendar/events/', { params })
    return response.data
  },

  getById: async (id: number) => {
    const response = await api.get<CalendarEvent>(`/calendar/events/${id}/`)
    return response.data
  },

  create: async (data: Partial<CalendarEvent>) => {
    const response = await api.post<CalendarEvent>('/calendar/events/', data)
    return response.data
  },

  update: async (id: number, data: Partial<CalendarEvent>) => {
    const response = await api.patch<CalendarEvent>(`/calendar/events/${id}/`, data)
    return response.data
  },

  delete: async (id: number) => {
    await api.delete(`/calendar/events/${id}/`)
  },

  getMonth: async (year: number, month: number, household?: number) => {
    const response = await api.get<CalendarEvent[]>('/calendar/events/month/', { params: { year, month, household } })
    return response.data
  },

  getWeek: async (date: string, household?: number) => {
    const response = await api.get<CalendarEvent[]>('/calendar/events/week/', { params: { date, household } })
    return response.data
  },

  getDay: async (date: string, household?: number) => {
    const response = await api.get<CalendarEvent[]>('/calendar/events/day/', { params: { date, household } })
    return response.data
  },

  getAgenda: async (start: string, end: string, household?: number) => {
    const response = await api.get<CalendarEvent[]>('/calendar/events/agenda/', { params: { start, end, household } })
    return response.data
  },
}