import { describe, it, expect, vi } from 'vitest'
import { renderWithProviders } from './pages.test'
import { NotificationsPage } from '../pages/NotificationsPage'

vi.mock('../services/notificationService', () => ({
  notificationService: {
    getAll: vi.fn().mockResolvedValue({ results: [] }),
    markAsRead: vi.fn().mockResolvedValue({}),
    markAllAsRead: vi.fn().mockResolvedValue({}),
  },
}))

describe('NotificationsPage', () => {
  it('renders notifications page without crashing', () => {
    renderWithProviders(<NotificationsPage />)
    expect(true).toBe(true)
  })
})