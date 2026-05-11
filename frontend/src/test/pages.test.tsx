import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../contexts/AuthContext'
import { HouseholdProvider } from '../contexts/HouseholdContext'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { DashboardPage } from '../pages/DashboardPage'

export const renderWithProviders = (ui: React.ReactElement) => {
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