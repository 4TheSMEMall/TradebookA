import { useMemo, useState } from 'react'
import type { SupplierDTO } from '@tradebook/shared-types'
import { useAuthStore } from '@/stores/authStore'
import {
  useCreateSupplier,
  useDeleteSupplier,
  useLinkSupplierStockItem,
  useSupplierStockLinks,
  useSuppliersList,
  useUnlinkSupplierStockItem,
  useUpdateSupplier,
} from '@/hooks/useSuppliers'
import { useStockList } from '@/hooks/useStock'

const splitProducts = (value?: string) => {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

const formatDate = (value: string) => {
  return new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
}

const fmt = (n: number) => 'N' + n.toLocaleString('en-NG', { maximumFractionDigits: 0 })

const normalizePhoneForLink = (phone?: string) => {
  if (!phone) return ''
  const digits = phone.replace(/\D/g, '')
  if (digits.startsWith('0')) return `234${digits.slice(1)}`
  return digits
}

const getSupplierSignals = (supplier: SupplierDTO) => {
  const products = splitProducts(supplier.itemCategory)
  const hasPhone = Boolean(supplier.phoneNumber)
  const hasNotes = Boolean(supplier.note?.trim())
  const score = [products.length > 0, hasPhone, hasNotes].filter(Boolean).length

  if (score >= 3) return { label: 'Well documented', tone: '#4ade80', bg: 'rgba(74,222,128,0.12)' }
  if (score === 2) return { label: 'Useful profile', tone: '#facc15', bg: 'rgba(250,204,21,0.12)' }
  return { label: 'Needs detail', tone: '#fb923c', bg: 'rgba(251,146,60,0.12)' }
}

const matchesSupplierProduct = (itemName: string, products: string[]) => {
  const normalizedItem = itemName.toLowerCase()
  return products.some((product) => {
    const normalizedProduct = product.toLowerCase()
    return normalizedItem.includes(normalizedProduct) || normalizedProduct.includes(normalizedItem)
  })
}

type SupplierFormProps = {
  supplier?: SupplierDTO
  onClose: () => void
}

const SupplierSheet = ({ supplier, onClose }: SupplierFormProps) => {
  const [name, setName] = useState(supplier?.name ?? '')
  const [phoneNumber, setPhoneNumber] = useState(supplier?.phoneNumber ?? '')
  const [itemCategory, setItemCategory] = useState(supplier?.itemCategory ?? '')
  const [note, setNote] = useState(supplier?.note ?? '')
  const createSupplier = useCreateSupplier()
  const updateSupplier = useUpdateSupplier()
  const isEditing = Boolean(supplier)
  const isPending = createSupplier.isPending || updateSupplier.isPending

  const submit = () => {
    const payload = {
      name: name.trim(),
      phoneNumber: phoneNumber.trim() || undefined,
      itemCategory: itemCategory.trim() || undefined,
      note: note.trim() || undefined,
    }

    if (supplier) {
      updateSupplier.mutate({ id: supplier.id, data: payload }, { onSuccess: onClose })
      return
    }

    createSupplier.mutate(payload, { onSuccess: onClose })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end animate-fade-in" style={{ background: 'rgba(10,5,2,0.82)', backdropFilter: 'blur(8px)' }} onClick={onClose}>
      <div className="mx-auto flex max-h-[92vh] w-full max-w-xl flex-col gap-5 overflow-y-auto rounded-t-[2rem] px-5 pt-5 animate-slide-up md:px-7" style={{ background: 'linear-gradient(160deg, #24150c 0%, #130b07 100%)', border: '1px solid rgba(255,255,255,0.1)', borderBottom: 'none', paddingBottom: 'calc(2.5rem + env(safe-area-inset-bottom))' }} onClick={e => e.stopPropagation()}>
        <div className="mx-auto mb-1 rounded-full" style={{ width: 42, height: 4, background: 'rgba(255,255,255,0.18)' }} />
        <div>
          <p className="label-base mb-1">{isEditing ? 'Supplier profile' : 'New trading partner'}</p>
          <h2 className="font-display text-2xl font-bold text-primary wonky">{isEditing ? 'Edit supplier' : 'Add supplier'}</h2>
        </div>

        <div className="grid gap-3">
          <input type="text" className="input-base" placeholder="Supplier name" value={name} onChange={(e) => setName(e.target.value)} />
          <input type="tel" className="input-base" placeholder="Phone number, e.g. 080..." value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
          <input type="text" className="input-base" placeholder="Products supplied, e.g. rice, oil, drinks" value={itemCategory} onChange={(e) => setItemCategory(e.target.value)} />
          <textarea className="input-base min-h-28 resize-none" placeholder="Supplier notes: delivery days, discount terms, payment preference..." value={note} onChange={(e) => setNote(e.target.value)} />
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
          <p className="font-ui text-sm font-bold text-primary">Profile tip</p>
          <p className="mt-1 text-sm text-secondary">Add products and terms now. Later, this will help TradeBook suggest who to restock from and warn you before supplier payments are due.</p>
        </div>

        <button className="btn-primary" disabled={!name.trim() || isPending} onClick={submit}>{isPending ? 'Saving...' : isEditing ? 'Save supplier' : 'Add supplier'}</button>
      </div>
    </div>
  )
}

type SupplierProfileProps = {
  supplier: SupplierDTO
  isOwner: boolean
  isOnline: boolean
  onClose: () => void
  onEdit: () => void
  onDelete: () => void
}

const SupplierProfile = ({ supplier, isOwner, isOnline, onClose, onEdit, onDelete }: SupplierProfileProps) => {
  const [stockToLink, setStockToLink] = useState('')
  const [makePreferred, setMakePreferred] = useState(true)
  const products = splitProducts(supplier.itemCategory)
  const phoneLink = normalizePhoneForLink(supplier.phoneNumber)
  const signal = getSupplierSignals(supplier)
  const whatsappText = encodeURIComponent(`Hello ${supplier.name}, this is TradeBook. I want to discuss my next restock.`)
  const { data: lowStockData } = useStockList({ lowStockOnly: true })
  const { data: allStockData } = useStockList({})
  const { data: linkedStock = [], isLoading: linksLoading } = useSupplierStockLinks(supplier.id)
  const linkStockItem = useLinkSupplierStockItem()
  const unlinkStockItem = useUnlinkSupplierStockItem()
  const lowStockItems = lowStockData?.pages.flatMap((page) => page.data) ?? []
  const allStockItems = allStockData?.pages.flatMap((page) => page.data) ?? []
  const linkedStockIds = new Set(linkedStock.map((link) => link.stockItemId))
  const availableStockItems = allStockItems.filter((item) => !linkedStockIds.has(item.id))
  const matchingLowStock = products.length > 0
    ? lowStockItems.filter((item) => matchesSupplierProduct(item.itemName, products)).slice(0, 4)
    : []
  const linkedLowStock = linkedStock.filter((link) => link.stockItem?.isLowStock)
  const watchlistItems = linkedLowStock.length > 0
    ? linkedLowStock.map((link) => link.stockItem).filter(Boolean)
    : matchingLowStock

  const submitStockLink = () => {
    if (!stockToLink) return
    linkStockItem.mutate(
      { supplierId: supplier.id, stockItemId: stockToLink, isPreferred: makePreferred },
      {
        onSuccess: () => {
          setStockToLink('')
          setMakePreferred(true)
        },
      },
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end animate-fade-in" style={{ background: 'rgba(10,5,2,0.82)', backdropFilter: 'blur(8px)' }} onClick={onClose}>
      <div className="mx-auto max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-t-[2rem] px-5 pt-5 animate-slide-up md:px-7" style={{ background: 'linear-gradient(160deg, #24150c 0%, #110a07 100%)', border: '1px solid rgba(255,255,255,0.1)', borderBottom: 'none', paddingBottom: 'calc(2.5rem + env(safe-area-inset-bottom))' }} onClick={e => e.stopPropagation()}>
        <div className="mx-auto mb-5 rounded-full" style={{ width: 42, height: 4, background: 'rgba(255,255,255,0.18)' }} />

        <div className="rounded-[1.75rem] border border-white/10 p-5" style={{ background: 'radial-gradient(circle at top left, rgba(245,158,11,0.18), transparent 34%), linear-gradient(145deg, rgba(255,255,255,0.08), rgba(255,255,255,0.025))' }}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="label-base mb-1">Supplier profile</p>
              <h2 className="font-display text-3xl font-bold text-primary wonky">{supplier.name}</h2>
              <p className="mt-2 text-sm text-secondary">{supplier.phoneNumber || 'No phone number yet'}</p>
            </div>
            <span className="rounded-full px-3 py-1.5 font-ui text-xs font-bold" style={{ color: signal.tone, background: signal.bg, border: `1px solid ${signal.tone}33` }}>{signal.label}</span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
              <p className="label-base">Products</p>
              <p className="mt-1 font-display text-2xl font-bold text-primary">{products.length || 0}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
              <p className="label-base">Added</p>
              <p className="mt-1 font-ui text-sm font-bold text-primary">{formatDate(supplier.createdAt)}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/15 p-3">
              <p className="label-base">Updated</p>
              <p className="mt-1 font-ui text-sm font-bold text-primary">{formatDate(supplier.updatedAt)}</p>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <a className={`rounded-2xl px-4 py-3 text-center font-ui text-sm font-bold ${supplier.phoneNumber ? '' : 'pointer-events-none opacity-45'}`} href={supplier.phoneNumber ? `tel:${supplier.phoneNumber}` : undefined} style={{ background: 'rgba(45,58,124,0.35)', color: '#dbe4ff', border: '1px solid rgba(117,133,200,0.35)' }}>Call</a>
          <a className={`rounded-2xl px-4 py-3 text-center font-ui text-sm font-bold ${phoneLink ? '' : 'pointer-events-none opacity-45'}`} href={phoneLink ? `https://wa.me/${phoneLink}?text=${whatsappText}` : undefined} target="_blank" rel="noreferrer" style={{ background: 'rgba(34,197,94,0.13)', color: '#86efac', border: '1px solid rgba(34,197,94,0.25)' }}>WhatsApp</a>
          <button className="rounded-2xl px-4 py-3 text-center font-ui text-sm font-bold" onClick={() => { window.location.href = '/stock' }} style={{ background: 'rgba(245,158,11,0.14)', color: '#facc15', border: '1px solid rgba(245,158,11,0.28)' }}>Restock</button>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-4">
            <p className="font-ui text-sm font-bold text-primary">Products supplied</p>
            {products.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {products.map((product) => (
                  <span key={product} className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ color: '#f5ede0', background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.22)' }}>{product}</span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-secondary">No products mapped yet. Add products so restock planning becomes smarter.</p>
            )}
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-4">
            <p className="font-ui text-sm font-bold text-primary">Supplier notes</p>
            <p className="mt-2 text-sm leading-6 text-secondary">{supplier.note || 'No delivery, discount, or payment terms captured yet.'}</p>
          </div>
        </div>

        <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.04] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-ui text-sm font-bold text-primary">Linked stock items</p>
              <p className="mt-1 text-xs text-secondary">These are confirmed products this supplier can provide.</p>
            </div>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-secondary">{linkedStock.length} linked</span>
          </div>

          {isOwner ? (
            <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto_auto]">
              <select className="input-base" value={stockToLink} onChange={(e) => setStockToLink(e.target.value)} disabled={!isOnline || availableStockItems.length === 0}>
                <option value="">{availableStockItems.length === 0 ? 'No unlinked stock item available' : 'Choose stock item to link'}</option>
                {availableStockItems.map((item) => (
                  <option key={item.id} value={item.id}>{item.itemName}</option>
                ))}
              </select>
              <label className="flex items-center gap-2 rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-secondary">
                <input type="checkbox" checked={makePreferred} onChange={(e) => setMakePreferred(e.target.checked)} />
                Preferred
              </label>
              <button className="btn-primary" onClick={submitStockLink} disabled={!stockToLink || !isOnline || linkStockItem.isPending}>
                {linkStockItem.isPending ? 'Linking...' : 'Link'}
              </button>
            </div>
          ) : null}

          {linksLoading ? (
            <div className="mt-4 h-20 rounded-2xl skeleton" />
          ) : linkedStock.length > 0 ? (
            <div className="mt-4 grid gap-2">
              {linkedStock.map((link) => {
                const item = link.stockItem
                if (!item) return null
                return (
                  <div key={link.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/15 px-3 py-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-primary">{item.itemName}</p>
                        {link.isPreferred ? <span className="rounded-full bg-[#f59e0b]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#facc15]">Preferred</span> : null}
                        {item.isLowStock ? <span className="rounded-full bg-[#f87171]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#f87171]">Low</span> : null}
                      </div>
                      <p className="mt-1 text-xs text-secondary">{item.quantity.toLocaleString('en-NG')} {item.unitName} left · Cost {fmt(item.costPrice)}</p>
                    </div>
                    {isOwner ? (
                      <button
                        className="rounded-full px-3 py-1.5 text-xs font-bold"
                        style={{ background: 'rgba(248,113,113,0.12)', color: '#f87171', border: '1px solid rgba(248,113,113,0.22)' }}
                        disabled={!isOnline || unlinkStockItem.isPending}
                        onClick={() => unlinkStockItem.mutate({ supplierId: supplier.id, stockItemId: item.id })}
                      >
                        Unlink
                      </button>
                    ) : null}
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-white/10 bg-black/15 px-3 py-3 text-sm text-secondary">
              No stock linked yet. Link products here so TradeBook stops guessing and knows exactly who supplies what.
            </p>
          )}
        </div>

        <div className="mt-4 rounded-3xl border border-white/10 p-4" style={{ background: 'linear-gradient(145deg, rgba(245,158,11,0.1), rgba(255,255,255,0.035))' }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-ui text-sm font-bold text-primary">Restock watchlist</p>
              <p className="mt-1 text-xs text-secondary">Low-stock items that seem connected to this supplier.</p>
            </div>
            <span className="rounded-full bg-black/20 px-3 py-1 text-xs font-bold text-[#facc15]">{watchlistItems.length} match{watchlistItems.length === 1 ? '' : 'es'}</span>
          </div>

          {watchlistItems.length > 0 ? (
            <div className="mt-4 grid gap-2">
              {watchlistItems.map((item) => item ? (
                <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/15 px-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-primary">{item.itemName}</p>
                    <p className="text-xs text-secondary">Alert at {item.lowStockThreshold.toLocaleString('en-NG')} {item.unitName}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-bold text-[#f87171]">{item.quantity.toLocaleString('en-NG')}</p>
                    <p className="text-[11px] text-secondary">{item.unitName} left</p>
                  </div>
                </div>
              ) : null)}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-white/10 bg-black/15 px-3 py-3 text-sm text-secondary">
              No matching low-stock items yet. Add clearer product names like “rice, oil, drinks” to this supplier so TradeBook can connect the dots.
            </p>
          )}
        </div>

        <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.04] p-4">
          <p className="font-ui text-sm font-bold text-primary">Activity timeline</p>
          <div className="mt-4 space-y-3">
            <div className="flex gap-3">
              <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
              <div>
                <p className="text-sm font-bold text-primary">Supplier added</p>
                <p className="text-xs text-secondary">{formatDate(supplier.createdAt)}</p>
              </div>
            </div>
            <div className="flex gap-3">
              <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#7585c8]" />
              <div>
                <p className="text-sm font-bold text-primary">Profile last updated</p>
                <p className="text-xs text-secondary">{formatDate(supplier.updatedAt)}</p>
              </div>
            </div>
            <div className="flex gap-3 opacity-70">
              <span className="mt-1 h-2.5 w-2.5 rounded-full bg-white/30" />
              <div>
                <p className="text-sm font-bold text-primary">Purchase history coming next</p>
                <p className="text-xs text-secondary">When stock purchases are linked, this area will show restocks, payments, and price changes.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button className="btn-primary flex-1" onClick={onEdit}>Edit supplier</button>
          {isOwner ? (
            <button
              className="rounded-2xl px-4 py-3 font-ui text-sm font-bold"
              style={{ background: 'rgba(248,113,113,0.12)', color: '#f87171', border: '1px solid rgba(248,113,113,0.24)' }}
              onClick={onDelete}
              disabled={!isOnline}
            >
              Delete
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export const SuppliersPage = () => {
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [editingSupplier, setEditingSupplier] = useState<SupplierDTO | null>(null)
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierDTO | null>(null)
  const trader = useAuthStore((state) => state.trader)
  const isOwner = trader?.role !== 'SALESPERSON'
  const { data, isLoading } = useSuppliersList(search || undefined)
  const deleteSupplier = useDeleteSupplier()

  const suppliers = data?.pages.flatMap((page) => page.data) ?? []
  const isOnline = navigator.onLine

  const metrics = useMemo(() => {
    const productNames = new Set<string>()
    let withPhone = 0
    let documented = 0

    suppliers.forEach((supplier) => {
      if (supplier.phoneNumber) withPhone += 1
      if (supplier.note || supplier.itemCategory) documented += 1
      splitProducts(supplier.itemCategory).forEach((product) => productNames.add(product.toLowerCase()))
    })

    return {
      total: suppliers.length,
      withPhone,
      documented,
      products: productNames.size,
    }
  }, [suppliers])

  const handleDelete = (supplier: SupplierDTO) => {
    deleteSupplier.mutate(supplier.id, {
      onSuccess: () => {
        setSelectedSupplier(null)
        setEditingSupplier(null)
      },
    })
  }

  return (
    <div className="min-h-screen px-4 pb-8 pt-10 md:px-6 xl:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="overflow-hidden rounded-[2rem] border border-white/10" style={{ background: 'radial-gradient(circle at 18% 0%, rgba(245,158,11,0.25), transparent 30%), radial-gradient(circle at 90% 10%, rgba(117,133,200,0.22), transparent 28%), linear-gradient(145deg, #28170e 0%, #150d08 100%)' }}>
          <div className="grid gap-6 p-5 md:grid-cols-[1.1fr_0.9fr] md:p-7">
            <div>
              <p className="label-base mb-2">Supplier intelligence</p>
              <h1 className="font-display text-4xl font-bold text-primary wonky md:text-5xl">Know who keeps your shelves alive.</h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-secondary">Track supplier contacts, products, terms, and quick restock actions from one sharper workspace.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button onClick={() => setAddOpen(true)} className="btn-primary">+ Add supplier</button>
                <button onClick={() => window.location.href = '/stock'} className="rounded-2xl px-4 py-3 font-ui text-sm font-bold" style={{ background: 'rgba(255,255,255,0.08)', color: '#f5ede0', border: '1px solid rgba(255,255,255,0.12)' }}>Open stock</button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                ['Suppliers', metrics.total],
                ['Contactable', metrics.withPhone],
                ['Product maps', metrics.products],
                ['Documented', metrics.documented],
              ].map(([label, value]) => (
                <div key={label} className="rounded-3xl border border-white/10 bg-black/15 p-4">
                  <p className="label-base">{label}</p>
                  <p className="mt-2 font-display text-3xl font-bold text-primary">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto]">
          <input className="input-base" placeholder="Search by supplier, phone, or product supplied" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-secondary">
            {isOnline ? 'Online sync ready' : 'Offline mode: changes will queue'}
          </div>
        </div>

        <div className="mt-4 rounded-[2rem] border border-white/10 bg-[#231510]/90 overflow-hidden">
          <div className="border-b border-white/10 px-4 py-4 md:px-5">
            <p className="font-ui text-sm font-bold text-primary">Supplier relationship board</p>
            <p className="mt-1 text-xs text-secondary">Tap any supplier to view profile, products, notes, and quick actions.</p>
          </div>

          {isLoading ? (
            <div className="grid gap-3 p-4 md:grid-cols-2">
              <div className="h-36 rounded-3xl skeleton" />
              <div className="h-36 rounded-3xl skeleton" />
            </div>
          ) : suppliers.length === 0 ? (
            <div className="p-6 text-center">
              <p className="font-display text-2xl font-bold text-primary">No suppliers yet.</p>
              <p className="mt-2 text-sm text-secondary">Add your first supplier so restock planning can start feeling serious.</p>
              <button className="btn-primary mt-5" onClick={() => setAddOpen(true)}>Add supplier</button>
            </div>
          ) : (
            <div className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
              {suppliers.map((supplier) => {
                const products = splitProducts(supplier.itemCategory)
                const signal = getSupplierSignals(supplier)

                return (
                  <button key={supplier.id} className="group rounded-3xl border border-white/10 bg-white/[0.035] p-4 text-left transition hover:-translate-y-0.5 hover:bg-white/[0.06]" onClick={() => setSelectedSupplier(supplier)}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-ui text-base font-bold text-primary">{supplier.name}</p>
                        <p className="mt-1 truncate text-xs text-secondary">{supplier.phoneNumber || 'No phone number'}</p>
                      </div>
                      <span className="rounded-full px-2.5 py-1 font-ui text-[11px] font-bold" style={{ color: signal.tone, background: signal.bg }}>{signal.label}</span>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {products.slice(0, 3).map((product) => (
                        <span key={product} className="rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ color: '#f5ede0', background: 'rgba(245,158,11,0.12)' }}>{product}</span>
                      ))}
                      {products.length > 3 ? <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-secondary">+{products.length - 3}</span> : null}
                      {products.length === 0 ? <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-secondary">No products mapped</span> : null}
                    </div>

                    <p className="mt-4 line-clamp-2 text-xs leading-5 text-secondary">{supplier.note || 'No delivery terms or supplier notes yet.'}</p>
                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                      <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-secondary">Added {formatDate(supplier.createdAt)}</span>
                      <span className="text-xs font-bold text-[#facc15]">View</span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {addOpen ? <SupplierSheet onClose={() => setAddOpen(false)} /> : null}
      {editingSupplier ? <SupplierSheet supplier={editingSupplier} onClose={() => setEditingSupplier(null)} /> : null}
      {selectedSupplier ? (
        <SupplierProfile
          supplier={selectedSupplier}
          isOwner={isOwner}
          isOnline={isOnline}
          onClose={() => setSelectedSupplier(null)}
          onEdit={() => {
            setEditingSupplier(selectedSupplier)
            setSelectedSupplier(null)
          }}
          onDelete={() => handleDelete(selectedSupplier)}
        />
      ) : null}
    </div>
  )
}
