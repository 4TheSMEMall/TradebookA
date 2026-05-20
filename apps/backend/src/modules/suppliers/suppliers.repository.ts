import { Prisma } from '@prisma/client'
import { prisma } from '../../prisma/client'
import { CreateSupplierInput, LinkSupplierStockInput, ListSuppliersQuery, UpdateSupplierInput } from './suppliers.schema'

const supplierSelect = {
  id: true,
  name: true,
  phoneNumber: true,
  itemCategory: true,
  note: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.SupplierSelect

const supplierStockLinkSelect = {
  id: true,
  supplierId: true,
  stockItemId: true,
  isPreferred: true,
  lastCostPrice: true,
  note: true,
  createdAt: true,
  updatedAt: true,
  supplier: {
    select: {
      id: true,
      name: true,
      phoneNumber: true,
    },
  },
  stockItem: {
    select: {
      id: true,
      itemName: true,
      quantity: true,
      unitName: true,
      unitPrice: true,
      costPrice: true,
      lowStockThreshold: true,
    },
  },
} as const

export const suppliersRepository = {
  async upsert(traderId: string, input: CreateSupplierInput) {
    return prisma.supplier.upsert({
      where: { id: input.id },
      create: {
        id: input.id,
        traderId,
        name: input.name,
        phoneNumber: input.phoneNumber ?? null,
        itemCategory: input.itemCategory?.trim() || null,
        note: input.note?.trim() || null,
      },
      update: {
        name: input.name,
        phoneNumber: input.phoneNumber ?? null,
        itemCategory: input.itemCategory?.trim() || null,
        note: input.note?.trim() || null,
      },
      select: supplierSelect,
    })
  },

  async findMany(traderId: string, query: ListSuppliersQuery) {
    const { cursor, pageSize, search } = query
    const where: Prisma.SupplierWhereInput = {
      traderId,
      ...(cursor ? { createdAt: { lt: new Date(cursor) } } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { phoneNumber: { contains: search, mode: 'insensitive' } },
              { itemCategory: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    }

    const raw = await prisma.supplier.findMany({
      where,
      select: supplierSelect,
      orderBy: { createdAt: 'desc' },
      take: pageSize + 1,
    })

    const hasNextPage = raw.length > pageSize
    const suppliers = hasNextPage ? raw.slice(0, pageSize) : raw
    const nextCursor = hasNextPage && suppliers.length > 0 ? suppliers[suppliers.length - 1].createdAt.toISOString() : null

    return { suppliers, nextCursor, hasNextPage }
  },

  async findById(id: string, traderId: string) {
    return prisma.supplier.findFirst({ where: { id, traderId }, select: supplierSelect })
  },

  async update(id: string, traderId: string, input: UpdateSupplierInput) {
    return prisma.supplier.updateMany({
      where: { id, traderId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phoneNumber !== undefined ? { phoneNumber: input.phoneNumber || null } : {}),
        ...(input.itemCategory !== undefined ? { itemCategory: input.itemCategory?.trim() || null } : {}),
        ...(input.note !== undefined ? { note: input.note?.trim() || null } : {}),
      },
    })
  },

  async delete(id: string, traderId: string) {
    return prisma.supplier.deleteMany({ where: { id, traderId } })
  },

  async findStockLinks(supplierId: string, traderId: string) {
    return (prisma as any).supplierStockLink.findMany({
      where: { supplierId, traderId },
      select: supplierStockLinkSelect,
      orderBy: [{ isPreferred: 'desc' }, { updatedAt: 'desc' }],
    })
  },

  async linkStockItem(supplierId: string, traderId: string, input: LinkSupplierStockInput) {
    return prisma.$transaction(async (tx) => {
      const [supplier, stockItem] = await Promise.all([
        tx.supplier.findFirst({ where: { id: supplierId, traderId }, select: { id: true } }),
        tx.stockItem.findFirst({ where: { id: input.stockItemId, traderId }, select: { id: true } }),
      ])

      if (!supplier || !stockItem) return null

      if (input.isPreferred) {
        await (tx as any).supplierStockLink.updateMany({
          where: { traderId, stockItemId: input.stockItemId },
          data: { isPreferred: false },
        })
      }

      return (tx as any).supplierStockLink.upsert({
        where: {
          supplierId_stockItemId: {
            supplierId,
            stockItemId: input.stockItemId,
          },
        },
        create: {
          traderId,
          supplierId,
          stockItemId: input.stockItemId,
          isPreferred: input.isPreferred,
          lastCostPrice: input.lastCostPrice != null ? new Prisma.Decimal(input.lastCostPrice) : null,
          note: input.note?.trim() || null,
        },
        update: {
          isPreferred: input.isPreferred,
          ...(input.lastCostPrice !== undefined ? { lastCostPrice: input.lastCostPrice != null ? new Prisma.Decimal(input.lastCostPrice) : null } : {}),
          ...(input.note !== undefined ? { note: input.note?.trim() || null } : {}),
        },
        select: supplierStockLinkSelect,
      })
    })
  },

  async unlinkStockItem(supplierId: string, stockItemId: string, traderId: string) {
    return (prisma as any).supplierStockLink.deleteMany({
      where: { supplierId, stockItemId, traderId },
    })
  },
}
