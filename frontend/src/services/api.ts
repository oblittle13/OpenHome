import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import type { ApiError, AuthTokens } from '@/types'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
})

let accessToken: string | null = null
let refreshToken: string | null = null

export const setTokens = (tokens: AuthTokens) => {
  accessToken = tokens.access
  refreshToken = tokens.refresh
  localStorage.setItem('access_token', tokens.access)
  localStorage.setItem('refresh_token', tokens.refresh)
}

export const getAccessToken = () => accessToken || localStorage.getItem('access_token')
export const getRefreshToken = () => refreshToken || localStorage.getItem('refresh_token')

export const clearTokens = () => {
  accessToken = null
  refreshToken = null
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
}

export const isAuthenticated = () => !!getAccessToken()

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken()
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const originalRequest = error.config
    if (error.response?.status === 401 && originalRequest && !originalRequest.url?.includes('/auth/token/')) {
      const storedRefresh = getRefreshToken()
      if (storedRefresh) {
        try {
          const response = await axios.post(`${import.meta.env.VITE_API_URL || '/api'}/auth/token/refresh/`, {
            refresh: storedRefresh,
          })
          const newTokens: AuthTokens = {
            access: response.data.access,
            refresh: storedRefresh,
          }
          setTokens(newTokens)
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newTokens.access}`
          }
          return api(originalRequest)
        } catch {
          clearTokens()
          window.location.href = '/login'
        }
      }
    }
    return Promise.reject(error)
  }
)

export default api