import api from './api'
import type { Account, AccountSummary, BudgetCategory, BudgetSummary, PaginatedResponse } from '@/types'

export interface BudgetFilters {
  household?: number
  is_active?: boolean
}

export interface AccountFilters {
  household?: number
  is_active?: boolean
  account_type?: string
}

export const budgetService = {
  getAccounts: async (params?: AccountFilters) => {
    const response = await api.get<PaginatedResponse<Account>>('/budget/accounts/', { params })
    return response.data
  },

  getAccountById: async (id: number) => {
    const response = await api.get<Account>(`/budget/accounts/${id}/`)
    return response.data
  },

  createAccount: async (data: Partial<Account>) => {
    const response = await api.post<Account>('/budget/accounts/', data)
    return response.data
  },

  updateAccount: async (id: number, data: Partial<Account>) => {
    const response = await api.patch<Account>(`/budget/accounts/${id}/`, data)
    return response.data
  },

  deleteAccount: async (id: number) => {
    await api.delete(`/budget/accounts/${id}/`)
  },

  getAccountSummary: async (household: number) => {
    const response = await api.get<AccountSummary>('/budget/accounts/summary/', { params: { household } })
    return response.data
  },

  getCategories: async (params?: BudgetFilters) => {
    const response = await api.get<PaginatedResponse<BudgetCategory>>('/budget/categories/', { params })
    return response.data
  },

  getCategoryById: async (id: number) => {
    const response = await api.get<BudgetCategory>(`/budget/categories/${id}/`)
    return response.data
  },

  createCategory: async (data: Partial<BudgetCategory>) => {
    const response = await api.post<BudgetCategory>('/budget/categories/', data)
    return response.data
  },

  updateCategory: async (id: number, data: Partial<BudgetCategory>) => {
    const response = await api.patch<BudgetCategory>(`/budget/categories/${id}/`, data)
    return response.data
  },

  deleteCategory: async (id: number) => {
    await api.delete(`/budget/categories/${id}/`)
  },

  getSummary: async (household: number, year?: number, month?: number) => {
    const response = await api.get<BudgetSummary>('/budget/categories/summary/', { params: { household, year, month } })
    return response.data
  },
}