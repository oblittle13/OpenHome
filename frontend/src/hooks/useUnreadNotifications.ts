import { useState, useEffect } from 'react'
import { notificationService } from '@/services/notificationService'

interface UnreadState {
  count: number
  loading: boolean
}

export function useUnreadNotifications() {
  const [state, setState] = useState<UnreadState>({ count: 0, loading: true })

  const fetchCount = async () => {
    try {
      const data = await notificationService.getUnreadCount()
      setState({ count: data.unread, loading: false })
    } catch {
      setState(prev => ({ ...prev, loading: false }))
    }
  }

  useEffect(() => {
    fetchCount()
    const interval = setInterval(fetchCount, 30000)
    window.addEventListener('notifications:changed', fetchCount)
    return () => {
      clearInterval(interval)
      window.removeEventListener('notifications:changed', fetchCount)
    }
  }, [])

  return state
}
