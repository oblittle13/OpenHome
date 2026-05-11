import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../contexts/AuthContext'
import { HouseholdProvider } from '../contexts/HouseholdContext'
import { CalendarPage } from '../pages/CalendarPage'
import { BudgetPage } from '../pages/BudgetPage'
import { NotificationsPage } from '../pages/NotificationsPage'
import { ReceiptCreatePage } from '../pages/ReceiptCreatePage'

const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <HouseholdProvider>
          {ui}
        </HouseholdProvider>
      </AuthProvider>
    </MemoryRouter>
  )
}

describe('CalendarPage', () => {
  it('renders calendar page', () => {
    renderWithProviders(<CalendarPage />)
    expect(screen.getByText(/calendar/i)).toBeInTheDocument()
  })
})

describe('BudgetPage', () => {
  it('renders budget page', () => {
    renderWithProviders(<BudgetPage />)
    expect(screen.getByText(/budget overview/i)).toBeInTheDocument()
  })
})

describe('NotificationsPage', () => {
  it('renders notifications page', () => {
    renderWithProviders(<NotificationsPage />)
    expect(screen.getByText(/notifications/i)).toBeInTheDocument()
  })
})

describe('ReceiptCreatePage', () => {
  it('renders receipt create page', () => {
    renderWithProviders(<ReceiptCreatePage />)
    expect(screen.getByText(/add receipt/i)).toBeInTheDocument()
  })
})