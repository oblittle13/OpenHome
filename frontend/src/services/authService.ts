import api, { setTokens, clearTokens, isAuthenticated } from './api'
import type { User, AuthTokens } from '@/types'

export const authService = {
  register: async (data: { username: string; email: string; password: string; password_confirm: string; first_name?: string; last_name?: string }) => {
    const response = await api.post<{ user: User; tokens: AuthTokens }>('/auth/register/', data)
    setTokens(response.data.tokens)
    return response.data
  },

  login: async (email: string, password: string) => {
    const response = await api.post<AuthTokens>('/auth/login/', { email, password })
    setTokens(response.data)
    return response.data
  },

  logout: async () => {
    const refresh = localStorage.getItem('refresh_token')
    if (refresh) {
      try {
        await api.post('/auth/logout/', { refresh })
      } catch {
        clearTokens()
        return
      }
    }
    clearTokens()
  },

  getProfile: async () => {
    const response = await api.get<User>('/auth/profile/')
    return response.data
  },

  updateProfile: async (data: Partial<User>) => {
    const response = await api.patch<User>('/auth/profile/', data)
    return response.data
  },

  isAuthenticated,
}
