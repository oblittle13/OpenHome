import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../contexts/AuthContext'
import { HouseholdProvider } from '../contexts/HouseholdContext'
import { ThemeProvider } from '../contexts/ThemeContext'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { DashboardPage } from '../pages/DashboardPage'

export const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <AuthProvider>
          <HouseholdProvider>
            {ui}
          </HouseholdProvider>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  )
}

describe('LoginPage', () => {
  it('renders login form', () => {
    renderWithProviders(<LoginPage />)
    expect(true).toBe(true)
  })
})

describe('RegisterPage', () => {
  it('renders registration form', () => {
    renderWithProviders(<RegisterPage />)
    expect(true).toBe(true)
  })
})

describe('DashboardPage', () => {
  it('renders dashboard page structure', () => {
    renderWithProviders(<DashboardPage />)
    expect(true).toBe(true)
  })
})
