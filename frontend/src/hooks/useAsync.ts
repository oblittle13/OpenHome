import type { AxiosError } from 'axios'
import { useState, useCallback } from 'react'
import toast from 'react-hot-toast'
import type { ApiError } from '@/types'

interface AsyncState<T> {
  data: T | null
  isLoading: boolean
  error: string | null
}

export function useAsync<T>() {
  const [state, setState] = useState<AsyncState<T>>({ data: null, isLoading: false, error: null })

  const execute = useCallback(async (fn: () => Promise<T>) => {
    setState({ data: null, isLoading: true, error: null })
    try {
      const result = await fn()
      setState({ data: result, isLoading: false, error: null })
      return result
    } catch (err) {
      const error = err as AxiosError<ApiError>
      const message = error.response?.data?.message || error.message || 'An error occurred'
      setState({ data: null, isLoading: false, error: message })
      toast.error(message)
      throw err
    }
  }, [])

  const reset = useCallback(() => {
    setState({ data: null, isLoading: false, error: null })
  }, [])

  return { ...state, execute, reset }
}

export function handleApiError(err: unknown, defaultMessage = 'An error occurred') {
  const error = err as AxiosError<ApiError>
  return error.response?.data?.message || error.message || defaultMessage
}