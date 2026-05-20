import { AppError } from '../../middleware/errorHandler'
import { suppliersRepository } from './suppliers.repository'
import { CreateSupplierInput, LinkSupplierStockInput, ListSuppliersQuery, UpdateSupplierInput } from './suppliers.schema'

const toSupplierDTO = (supplier: any) => ({
  ...supplier,
  createdAt: supplier.createdAt.toISOString(),
  updatedAt: supplier.updatedAt.toISOString(),
})

const toSupplierStockLinkDTO = (link: any) => ({
  id: link.id,
  supplierId: link.supplierId,
  stockItemId: link.stockItemId,
  isPreferred: link.isPreferred,
  lastCostPrice: link.lastCostPrice == null ? null : Number(link.lastCostPrice),
  note: link.note,
  createdAt: link.createdAt.toISOString(),
  updatedAt: link.updatedAt.toISOString(),
  supplier: link.supplier,
  stockItem: link.stockItem
    ? {
        ...link.stockItem,
        unitPrice: Number(link.stockItem.unitPrice),
        costPrice: Number(link.stockItem.costPrice),
        isLowStock: link.stockItem.quantity <= link.stockItem.lowStockThreshold,
      }
    : undefined,
})

export const suppliersService = {
  async createOrSync(traderId: string, input: CreateSupplierInput) {
    const supplier = await suppliersRepository.upsert(traderId, input)
    return toSupplierDTO(supplier)
  },

  async list(traderId: string, query: ListSuppliersQuery) {
    const result = await suppliersRepository.findMany(traderId, query)
    return {
      data: result.suppliers.map(toSupplierDTO),
      meta: {
        nextCursor: result.nextCursor,
        hasNextPage: result.hasNextPage,
        pageSize: query.pageSize,
      },
      error: null,
    }
  },

  async getOne(id: string, traderId: string) {
    const supplier = await suppliersRepository.findById(id, traderId)
    if (!supplier) throw new AppError('Supplier not found', 404, 'NOT_FOUND')
    return toSupplierDTO(supplier)
  },

  async update(id: string, traderId: string, input: UpdateSupplierInput) {
    const result = await suppliersRepository.update(id, traderId, input)
    if (result.count === 0) throw new AppError('Supplier not found', 404, 'NOT_FOUND')
    return { updated: true }
  },

  async remove(id: string, traderId: string) {
    const result = await suppliersRepository.delete(id, traderId)
    if (result.count === 0) throw new AppError('Supplier not found', 404, 'NOT_FOUND')
    return { deleted: true }
  },

  async listStockLinks(id: string, traderId: string) {
    const supplier = await suppliersRepository.findById(id, traderId)
    if (!supplier) throw new AppError('Supplier not found', 404, 'NOT_FOUND')

    const links = await suppliersRepository.findStockLinks(id, traderId)
    return links.map(toSupplierStockLinkDTO)
  },

  async linkStockItem(id: string, traderId: string, input: LinkSupplierStockInput) {
    const link = await suppliersRepository.linkStockItem(id, traderId, input)
    if (!link) throw new AppError('Supplier or stock item not found', 404, 'NOT_FOUND')
    return toSupplierStockLinkDTO(link)
  },

  async unlinkStockItem(id: string, stockItemId: string, traderId: string) {
    const result = await suppliersRepository.unlinkStockItem(id, stockItemId, traderId)
    if (result.count === 0) throw new AppError('Supplier stock link not found', 404, 'NOT_FOUND')
    return { deleted: true }
  },
}
