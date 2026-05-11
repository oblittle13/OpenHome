import api from './api'
import type { Receipt, ReceiptLineItem, CategoryBreakdown, PaginatedResponse, ReceiptComment, ReceiptImage, ReceiptTotals } from '@/types'

export interface ReceiptFilters {
  household?: number
  paid_by?: number
  date_from?: string
  date_to?: string
  has_unallocated?: boolean
  search?: string
}

export interface CreateReceiptData {
  household: number
  merchant: string
  purchase_date: string
  total_amount: string
  tax_amount?: string
  tip_amount?: string
  notes?: string
  line_items_data?: Partial<ReceiptLineItem>[]
}

export interface BatchCategoryData {
  line_item_ids: number[]
  category_id: number | null
}

export interface CreateCommentData {
  receipt: number
  content: string
}

export interface UploadImageData {
  receipt: number
  image: File
}

export const receiptService = {
  getAll: async (params?: ReceiptFilters) => {
    const response = await api.get<PaginatedResponse<Receipt>>('/receipts/', { params })
    return response.data
  },

  getById: async (id: number) => {
    const response = await api.get<Receipt>(`/receipts/${id}/`)
    return response.data
  },

  create: async (data: CreateReceiptData) => {
    const response = await api.post<Receipt>('/receipts/', data)
    return response.data
  },

  update: async (id: number, data: Partial<CreateReceiptData>) => {
    const response = await api.patch<Receipt>(`/receipts/${id}/`, data)
    return response.data
  },

  delete: async (id: number) => {
    await api.delete(`/receipts/${id}/`)
  },

  getRecent: async (household?: number) => {
    const response = await api.get<Receipt[]>('/receipts/recent/', { params: { household } })
    return response.data
  },

  getUnallocated: async (household: number) => {
    const response = await api.get<Receipt[]>('/receipts/unallocated/', { params: { household } })
    return response.data
  },

  getTotals: async (household: number) => {
    const response = await api.get<ReceiptTotals>(`/receipts/totals/`, { params: { household } })
    return response.data
  },

  batchAssignCategory: async (data: BatchCategoryData) => {
    const response = await api.post<{ updated: number; category_id: number | null; message: string }>('/receipts/line-items/batch_assign_category/', data)
    return response.data
  },

  getComments: async (receiptId: number) => {
    const response = await api.get<ReceiptComment[]>(`/receipts/comments/?receipt=${receiptId}`)
    return response.data
  },

  createComment: async (data: CreateCommentData) => {
    const response = await api.post<ReceiptComment>('/receipts/comments/', data)
    return response.data
  },

  deleteComment: async (id: number) => {
    await api.delete(`/receipts/comments/${id}/`)
  },

  uploadImage: async (data: UploadImageData) => {
    const formData = new FormData()
    formData.append('receipt', String(data.receipt))
    formData.append('image', data.image)
    const response = await api.post<ReceiptImage>('/receipts/images/upload/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  },

  processOcr: async (imageId: number) => {
    const response = await api.post<{ status: string }>('/receipts/images/process/', { image_id: imageId })
    return response.data
  },
}