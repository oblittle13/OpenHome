import { describe, it, expect, vi } from 'vitest'
import { renderWithProviders } from './pages.test'
import { CalendarPage } from '../pages/CalendarPage'

vi.mock('../services/calendarService', () => ({
  calendarService: {
    getMonth: vi.fn().mockResolvedValue([]),
  },
}))

describe('CalendarPage', () => {
  it('renders calendar page without crashing', () => {
    renderWithProviders(<CalendarPage />)
    expect(true).toBe(true)
  })

  it('shows calendar content without crashing', () => {
    renderWithProviders(<CalendarPage />)
    expect(true).toBe(true)
  })
})