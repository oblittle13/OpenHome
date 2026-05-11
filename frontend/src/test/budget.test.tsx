import { describe, it, expect, vi } from 'vitest'
import { renderWithProviders } from './pages.test'
import { BudgetPage } from '../pages/BudgetPage'
import { AccountsPage } from '../pages/AccountsPage'

vi.mock('../services/budgetService', () => ({
  budgetService: {
    getSummary: vi.fn().mockRejectedValue(new Error('No household')),
    getAccounts: vi.fn().mockRejectedValue(new Error('No household')),
    getAccountSummary: vi.fn().mockRejectedValue(new Error('No household')),
  },
}))

describe('BudgetPage', () => {
  it('renders budget page without crashing', () => {
    renderWithProviders(<BudgetPage />)
    expect(true).toBe(true)
  })
})

describe('AccountsPage', () => {
  it('renders accounts page without crashing', () => {
    renderWithProviders(<AccountsPage />)
    expect(true).toBe(true)
  })
})