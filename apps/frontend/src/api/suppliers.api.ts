import { apiClient } from './client'
import type { CreateSupplierDTO, CursorPaginatedResponse, LinkSupplierStockDTO, SupplierDTO, SupplierStockLinkDTO, UpdateSupplierDTO } from '@tradebook/shared-types'

export const suppliersApi = {
  sync: async (data: CreateSupplierDTO) => {
    const res = await apiClient.post<{ data: SupplierDTO }>('/suppliers/sync', data)
    return res.data.data
  },

  list: async (params: { cursor?: string; pageSize?: number; search?: string }) => {
    const res = await apiClient.get<CursorPaginatedResponse<SupplierDTO>>('/suppliers', { params })
    return res.data
  },

  update: async (id: string, data: UpdateSupplierDTO) => {
    const res = await apiClient.patch<{ data: { updated: boolean } }>(`/suppliers/${id}`, data)
    return res.data.data
  },

  listStockLinks: async (id: string) => {
    const res = await apiClient.get<{ data: SupplierStockLinkDTO[] }>(`/suppliers/${id}/stock-links`)
    return res.data.data
  },

  linkStockItem: async (id: string, data: LinkSupplierStockDTO) => {
    const res = await apiClient.post<{ data: SupplierStockLinkDTO }>(`/suppliers/${id}/stock-links`, data)
    return res.data.data
  },

  unlinkStockItem: async (id: string, stockItemId: string) => {
    const res = await apiClient.delete<{ data: { deleted: boolean } }>(`/suppliers/${id}/stock-links/${stockItemId}`)
    return res.data.data
  },

  delete: async (id: string) => {
    const res = await apiClient.delete<{ data: { deleted: boolean } }>(`/suppliers/${id}`)
    return res.data.data
  },
}
