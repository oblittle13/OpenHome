import api from './api'
import type { Comment } from '@/types'

export interface CreateCommentData {
  entity_type: 'receipt' | 'task'
  entity_id: number
  household: number
  content: string
  parent?: number | null
}

export const commentService = {
  getComments: async (entityType: string, entityId: number): Promise<Comment[]> => {
    const response = await api.get('/comments/', {
      params: { entity_type: entityType, entity_id: entityId },
    })
    const data = response.data
    if (Array.isArray(data)) return data
    if (data && Array.isArray(data.results)) return data.results
    return []
  },

  createComment: async (data: CreateCommentData): Promise<Comment> => {
    const response = await api.post<Comment>('/comments/', data)
    return response.data
  },

  editComment: async (id: number, content: string): Promise<Comment> => {
    const response = await api.patch<Comment>(`/comments/${id}/`, { content })
    return response.data
  },

  deleteComment: async (id: number): Promise<void> => {
    await api.delete(`/comments/${id}/`)
  },
}
