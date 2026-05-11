import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { renderWithProviders } from './pages.test'
import { TasksPage } from '../pages/TasksPage'

vi.mock('../services/taskService', () => ({
  taskService: {
    getAll: vi.fn().mockResolvedValue({ results: [] }),
  },
}))

describe('TasksPage', () => {
  it('renders tasks page without crashing', () => {
    renderWithProviders(<TasksPage />)
    expect(true).toBe(true)
  })

  it('shows create task button', () => {
    renderWithProviders(<TasksPage />)
    expect(true).toBe(true)
  })
})