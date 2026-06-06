import api from './api'
import type { Household, HouseholdMember, PaginatedResponse } from '@/types'

export const householdService = {
  getAll: async (params?: { search?: string }) => {
    const response = await api.get<PaginatedResponse<Household>>('/households/', { params })
    return response.data
  },

  getById: async (id: number) => {
    const response = await api.get<Household>(`/households/${id}/`)
    return response.data
  },

  create: async (data: { name: string; description?: string; color?: string }) => {
    const response = await api.post<Household>('/households/', data)
    return response.data
  },

  update: async (id: number, data: Partial<Household>) => {
    const response = await api.patch<Household>(`/households/${id}/`, data)
    return response.data
  },

  delete: async (id: number) => {
    await api.delete(`/households/${id}/`)
  },

  getMembers: async (id: number) => {
    const response = await api.get<HouseholdMember[]>(`/households/${id}/members/`)
    return response.data
  },

  invite: async (id: number, data: { email: string; role: string }) => {
    const response = await api.post<{ token: string }>(`/households/${id}/invite/`, data)
    return response.data
  },

  acceptInvite: async (id: number, token: string) => {
    const response = await api.post(`/households/${id}/accept_invite/`, { token })
    return response.data
  },

  leave: async (id: number) => {
    const response = await api.delete(`/households/${id}/leave/`)
    return response.data
  },

  updateMemberRole: async (id: number, userId: number, role: string) => {
    const response = await api.patch(`/households/${id}/update_member_role/`, { user_id: userId, role }, { params: { user_id: userId } })
    return response.data
  },

  removeMember: async (id: number, userId: number) => {
    await api.delete(`/households/${id}/remove_member/`, { data: { user_id: userId } })
  },

  getPendingInvites: async () => {
    const response = await api.get<Array<{ household: string; household_id: number; role: string; token: string; expires_at: string }>>('/households/invites/pending/')
    return response.data
  },

  acceptGlobalInvite: async (token: string) => {
    const response = await api.post('/households/invites/accept/', { token })
    return response.data
  },

  declineGlobalInvite: async (token: string) => {
    const response = await api.post(`/households/invites/${token}/decline/`)
    return response.data
  },
}
