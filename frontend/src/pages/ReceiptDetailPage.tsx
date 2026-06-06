import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { receiptService, BatchCategoryData } from '@/services/receiptService'
import { budgetService } from '@/services/budgetService'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import type { BudgetCategory } from '@/types'
import { CommentThread } from '@/components/comments/CommentThread'
import styles from './ReceiptDetailPage.module.css'

interface LineItemEdit {
  id?: number
  name: string
  quantity: string
  unit_price: string
  category: number | null
}

interface ReceiptEdit {
  merchant: string
  purchase_date: string
  total_amount: string
  tax_amount: string
  tip_amount: string
  notes: string
}

export function ReceiptDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof receiptService.getById>> | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [categories, setCategories] = useState<BudgetCategory[]>([])
  const [selectedItems, setSelectedItems] = useState<number[]>([])
  const [showCategoryPicker, setShowCategoryPicker] = useState(false)
  const [quickAssignItemId, setQuickAssignItemId] = useState<number | null>(null)
  const [ocrLoading, setOcrLoading] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editForm, setEditForm] = useState<ReceiptEdit | null>(null)
  const [editItems, setEditItems] = useState<LineItemEdit[]>([])
  const [newItem, setNewItem] = useState<LineItemEdit>({ name: '', quantity: '1', unit_price: '', category: null })
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!id) return
    let mounted = true
    const fetch = async () => {
      setIsLoading(true)
      try {
        const receiptId = parseInt(id)
        if (isNaN(receiptId)) throw new Error('Invalid receipt ID')

        // Receipt fetch is critical — navigate away on failure
        const receiptData = await receiptService.getById(receiptId)
        if (!mounted) return
        setReceipt(receiptData)

        // Categories are non-critical — failure just leaves empty list
        const categoriesResult = await budgetService.getCategories({ household: receiptData.household }).catch(() => ({ results: [] }))
        if (!mounted) return
        setCategories(categoriesResult.results || [])
      } catch {
        if (mounted) navigate('/receipts')
      } finally {
        if (mounted) setIsLoading(false)
      }
    }
    fetch()
    return () => { mounted = false }
  }, [id])

  const startEditing = () => {
    if (!receipt) return
    setEditForm({
      merchant: receipt.merchant,
      purchase_date: receipt.purchase_date,
      total_amount: receipt.total_amount,
      tax_amount: receipt.tax_amount || '0',
      tip_amount: receipt.tip_amount || '0',
      notes: receipt.notes || '',
    })
    setEditItems(receipt.line_items.map(i => ({
      id: i.id,
      name: i.name,
      quantity: i.quantity,
      unit_price: i.unit_price,
      category: i.category || null,
    })))
    setIsEditing(true)
  }

  const cancelEditing = () => {
    setIsEditing(false)
    setEditForm(null)
    setEditItems([])
    setNewItem({ name: '', quantity: '1', unit_price: '', category: null })
  }

  const saveEditing = async () => {
    if (!receipt || !editForm) return
    try {
      const line_items_data = [
        ...editItems.filter(i => i.name && i.unit_price),
        ...(newItem.name && newItem.unit_price ? [{ ...newItem }] : []),
      ]
      await receiptService.update(receipt.id, {
        merchant: editForm.merchant,
        purchase_date: editForm.purchase_date,
        total_amount: editForm.total_amount,
        tax_amount: editForm.tax_amount,
        tip_amount: editForm.tip_amount,
        notes: editForm.notes,
        line_items_data,
      })
      const updated = await receiptService.getById(receipt.id)
      setReceipt(updated)
      setIsEditing(false)
      setEditForm(null)
      setEditItems([])
      setNewItem({ name: '', quantity: '1', unit_price: '', category: null })
      toast.success('Receipt updated!')
    } catch {
      toast.error('Failed to update receipt')
    }
  }

  const handleDelete = async () => {
    if (!receipt) return
    if (!window.confirm(`Delete receipt from "${receipt.merchant}"?\n\nThis cannot be undone.`)) return
    try {
      await receiptService.delete(receipt.id)
      toast.success('Receipt deleted')
      navigate('/receipts')
    } catch {
      toast.error('Failed to delete receipt')
    }
  }

  const handleItemSelect = (itemId: number) => {
    setSelectedItems(prev =>
      prev.includes(itemId) ? prev.filter(id => id !== itemId) : [...prev, itemId]
    )
  }

  const handleSelectAll = () => {
    if (!receipt) return
    if (selectedItems.length === receipt.line_items.length) {
      setSelectedItems([])
    } else {
      setSelectedItems(receipt.line_items.map(i => i.id))
    }
  }

  const openCategoryPicker = (singleItemId?: number) => {
    if (singleItemId !== undefined) {
      setQuickAssignItemId(singleItemId)
    }
    setShowCategoryPicker(true)
  }

  const closeCategoryPicker = () => {
    setShowCategoryPicker(false)
    setQuickAssignItemId(null)
  }

  const handleAssignCategory = async (categoryId: number | null) => {
    const targetIds = quickAssignItemId !== null ? [quickAssignItemId] : selectedItems
    if (targetIds.length === 0) return
    try {
      const data: BatchCategoryData = { line_item_ids: targetIds, category_id: categoryId }
      await receiptService.batchAssignCategory(data)
      const updated = await receiptService.getById(parseInt(id!))
      setReceipt(updated)
      setSelectedItems([])
      setQuickAssignItemId(null)
      setShowCategoryPicker(false)
      toast.success(`Category ${categoryId ? 'assigned' : 'removed'}`)
    } catch {
      toast.error('Failed to assign category')
    }
  }

  const handleDeleteItem = (index: number) => {
    setEditItems(prev => prev.filter((_, i) => i !== index))
  }


  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !receipt) return
    setOcrLoading(true)
    try {
      await receiptService.uploadImage({ receipt: receipt.id, image: file })
      const updated = await receiptService.getById(receipt.id)
      setReceipt(updated)
      toast.success('Receipt scanned and line items updated!')
    } catch {
      toast.error('OCR scan failed')
    } finally {
      setOcrLoading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const updateEditItem = (index: number, field: keyof LineItemEdit, value: string | number | null) => {
    setEditItems(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item))
  }

  if (isLoading) return <div className={styles.loading}>Loading...</div>
  if (!receipt) return <div className={styles.error}>Receipt not found</div>

  const unallocatedTotal = receipt.line_items
    .filter(item => !item.category)
    .reduce((sum, item) => sum + parseFloat(item.total_price), 0)

  const pickerTitle = quickAssignItemId !== null
    ? `Assign category`
    : `Assign to ${selectedItems.length} item${selectedItems.length !== 1 ? 's' : ''}`

  // ── EDIT MODE ────────────────────────────────────────────────────────────────
  if (isEditing && editForm) {
    return (
      <div className={styles.page}>
        <div className={styles.topBar}>
          <button className={styles.backBtn} onClick={cancelEditing}>← Cancel</button>
          <div className={styles.topBarActions}>
            <button className={styles.saveBtn} onClick={saveEditing}>Save Changes</button>
          </div>
        </div>
        <h2 className={styles.editTitle}>Edit Receipt</h2>

        <div className={styles.editSection}>
          <h3>Details</h3>
          <div className={styles.row}>
            <div className={styles.field}>
              <label>Merchant</label>
              <input type="text" value={editForm.merchant} onChange={e => setEditForm(p => p ? { ...p, merchant: e.target.value } : null)} />
            </div>
            <div className={styles.field}>
              <label>Date</label>
              <input type="date" value={editForm.purchase_date} onChange={e => setEditForm(p => p ? { ...p, purchase_date: e.target.value } : null)} />
            </div>
          </div>
          <div className={styles.row}>
            <div className={styles.field}>
              <label>Total</label>
              <input type="number" step="0.01" value={editForm.total_amount} onChange={e => setEditForm(p => p ? { ...p, total_amount: e.target.value } : null)} />
            </div>
            <div className={styles.field}>
              <label>Tax</label>
              <input type="number" step="0.01" value={editForm.tax_amount} onChange={e => setEditForm(p => p ? { ...p, tax_amount: e.target.value } : null)} />
            </div>
            <div className={styles.field}>
              <label>Tip</label>
              <input type="number" step="0.01" value={editForm.tip_amount} onChange={e => setEditForm(p => p ? { ...p, tip_amount: e.target.value } : null)} />
            </div>
          </div>
          <div className={styles.field}>
            <label>Notes</label>
            <textarea value={editForm.notes} onChange={e => setEditForm(p => p ? { ...p, notes: e.target.value } : null)} rows={2} />
          </div>
        </div>

        <div className={styles.editSection}>
          <h3>Line Items</h3>
          {editItems.map((item, idx) => (
            <div key={item.id ?? `new-${idx}`} className={styles.editItemRow}>
              <div className={styles.field} style={{ flex: 2, minWidth: 120 }}>
                <label>Item</label>
                <input type="text" value={item.name} onChange={e => updateEditItem(idx, 'name', e.target.value)} placeholder="Name" />
              </div>
              <div className={styles.field} style={{ width: 70, flexShrink: 0 }}>
                <label>Qty</label>
                <input type="number" value={item.quantity} onChange={e => updateEditItem(idx, 'quantity', e.target.value)} />
              </div>
              <div className={styles.field} style={{ width: 80, flexShrink: 0 }}>
                <label>Price</label>
                <input type="number" step="0.01" value={item.unit_price} onChange={e => updateEditItem(idx, 'unit_price', e.target.value)} />
              </div>
              <div className={styles.field} style={{ flex: 1, minWidth: 100 }}>
                <label>Category</label>
                <select value={item.category || ''} onChange={e => updateEditItem(idx, 'category', e.target.value ? parseInt(e.target.value) : null)}>
                  <option value="">None</option>
                  {categories.filter(c => c.is_active).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <button type="button" className={styles.removeBtn} onClick={() => handleDeleteItem(idx)} title="Remove">×</button>
            </div>
          ))}
          <div className={styles.editItemRow} style={{ background: 'var(--color-primary-25)', borderRadius: 'var(--radius)', padding: '8px' }}>
            <div className={styles.field} style={{ flex: 2, minWidth: 120 }}>
              <label>New Item</label>
              <input type="text" value={newItem.name} onChange={e => setNewItem(p => ({ ...p, name: e.target.value }))} placeholder="Name" />
            </div>
            <div className={styles.field} style={{ width: 70, flexShrink: 0 }}>
              <label>Qty</label>
              <input type="number" value={newItem.quantity} onChange={e => setNewItem(p => ({ ...p, quantity: e.target.value }))} />
            </div>
            <div className={styles.field} style={{ width: 80, flexShrink: 0 }}>
              <label>Price</label>
              <input type="number" step="0.01" value={newItem.unit_price} onChange={e => setNewItem(p => ({ ...p, unit_price: e.target.value }))} placeholder="0.00" />
            </div>
            <div className={styles.field} style={{ flex: 1, minWidth: 100 }}>
              <label>Category</label>
              <select value={newItem.category || ''} onChange={e => setNewItem(p => ({ ...p, category: e.target.value ? parseInt(e.target.value) : null }))}>
                <option value="">None</option>
                {categories.filter(c => c.is_active).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <button type="button" className={styles.addItemBtn} onClick={() => {
              if (newItem.name && newItem.unit_price) {
                setEditItems(prev => [...prev, { ...newItem }])
                setNewItem({ name: '', quantity: '1', unit_price: '', category: null })
              }
            }}>+</button>
          </div>
        </div>
      </div>
    )
  }

  // ── VIEW MODE ────────────────────────────────────────────────────────────────
  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <button className={styles.backBtn} onClick={() => navigate('/receipts')}>← Back</button>
        <div className={styles.topBarActions}>
          <button className={styles.editBtn} onClick={startEditing}>Edit</button>
          <button className={styles.deleteBtn} onClick={handleDelete}>Delete</button>
        </div>
      </div>

      <div className={styles.receiptHeader}>
        <div className={styles.receiptHeaderMain}>
          <h1 className={styles.merchantName}>{receipt.merchant}</h1>
          <span className={styles.receiptDate}>{format(new Date(receipt.purchase_date), 'MMMM d, yyyy')}</span>
          {receipt.paid_by_name && <span className={styles.paidBy}>Paid by {receipt.paid_by_name}</span>}
        </div>
        <div className={styles.receiptAmounts}>
          <span className={styles.totalAmount}>${parseFloat(receipt.total_amount).toFixed(2)}</span>
          <div className={styles.subAmounts}>
            {parseFloat(receipt.tax_amount || '0') > 0 && <span>Tax ${parseFloat(receipt.tax_amount || '0').toFixed(2)}</span>}
            {parseFloat(receipt.tip_amount || '0') > 0 && <span>Tip ${parseFloat(receipt.tip_amount || '0').toFixed(2)}</span>}
          </div>
        </div>
      </div>

      {unallocatedTotal > 0 && (
        <div className={styles.alertBanner}>
          <span>⚠️ ${unallocatedTotal.toFixed(2)} unallocated</span>
          {selectedItems.length > 0 && (
            <button className={styles.assignBannerBtn} onClick={() => openCategoryPicker()}>
              Assign {selectedItems.length} selected
            </button>
          )}
        </div>
      )}

      {selectedItems.length > 0 && (
        <div className={styles.selectionBar}>
          <span className={styles.selectionCount}>{selectedItems.length} selected</span>
          <div className={styles.selectionActions}>
            <button className={styles.selActionBtn} onClick={() => setSelectedItems([])}>Clear</button>
            <button className={styles.selActionBtn} onClick={handleSelectAll}>
              {selectedItems.length === receipt.line_items.length ? 'Deselect all' : 'Select all'}
            </button>
            <button className={styles.selActionBtnPrimary} onClick={() => openCategoryPicker()}>
              Assign Category
            </button>
          </div>
        </div>
      )}

      {showCategoryPicker && (
        <div className={styles.categoryPicker}>
          <div className={styles.categoryPickerHeader}>
            <span>{pickerTitle}</span>
            <button className={styles.categoryPickerClose} onClick={closeCategoryPicker}>✕</button>
          </div>
          <div className={styles.categoryList}>
            <button className={styles.categoryOption} onClick={() => handleAssignCategory(null)}>
              <span className={styles.categoryDot} style={{ background: 'var(--color-border)' }} />
              <span>Remove category</span>
            </button>
            {categories.filter(c => c.is_active).map(cat => (
              <button key={cat.id} className={styles.categoryOption} onClick={() => handleAssignCategory(cat.id)}>
                <span className={styles.categoryDot} style={{ background: cat.color }} />
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {receipt.line_items.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionHeaderLeft}>
              <h3>Items ({receipt.line_items.length})</h3>
              <label className={styles.selectAllLabel}>
                <input
                  type="checkbox"
                  checked={selectedItems.length === receipt.line_items.length && receipt.line_items.length > 0}
                  onChange={handleSelectAll}
                />
                <span>All</span>
              </label>
            </div>
            <label className={styles.scanUploadBtn}>
              {ocrLoading ? 'Scanning...' : '📷 Scan'}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleUploadImage}
                disabled={ocrLoading}
                style={{ display: 'none' }}
              />
            </label>
          </div>

          <div className={styles.lineItemsList}>
            {receipt.line_items.map(item => (
              <div
                key={item.id}
                className={[
                  styles.lineItemCard,
                  !item.category ? styles.unallocatedCard : '',
                  selectedItems.includes(item.id) ? styles.selectedCard : '',
                ].filter(Boolean).join(' ')}
              >
                <input
                  type="checkbox"
                  checked={selectedItems.includes(item.id)}
                  onChange={() => handleItemSelect(item.id)}
                  className={styles.itemCheckbox}
                  onClick={e => e.stopPropagation()}
                />
                <div className={styles.lineItemInfo}>
                  <span className={styles.lineItemName}>{item.name}</span>
                  <div className={styles.lineItemMeta}>
                    {parseFloat(item.quantity) !== 1 && (
                      <span className={styles.lineItemQty}>
                        {item.quantity} × ${parseFloat(item.unit_price).toFixed(2)}
                      </span>
                    )}
                    <button
                      className={item.category ? styles.catBadgeBtn : styles.addCatBtn}
                      style={item.category ? { background: item.category_color || '#888' } : {}}
                      onClick={() => openCategoryPicker(item.id)}
                    >
                      {item.category ? item.category_name : '+ Category'}
                    </button>
                  </div>
                </div>
                <span className={styles.lineItemTotal}>${parseFloat(item.total_price).toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className={styles.itemsTotals}>
            <span>Items: ${parseFloat(receipt.line_items_total || '0').toFixed(2)}</span>
            {parseFloat(receipt.allocated_total || '0') > 0 && (
              <span className={styles.allocatedAmt}>
                Allocated: ${parseFloat(receipt.allocated_total || '0').toFixed(2)}
              </span>
            )}
            {unallocatedTotal > 0 && (
              <span className={styles.unallocatedAmt}>
                Unallocated: ${unallocatedTotal.toFixed(2)}
              </span>
            )}
          </div>
        </div>
      )}

      {receipt.line_items.length === 0 && (
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h3>Items</h3>
          </div>
          <div className={styles.noItems}>
            <p>No line items yet.</p>
            <label className={styles.scanUploadBtnLarge}>
              {ocrLoading ? 'Scanning...' : '📷 Scan Receipt to Extract Items'}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleUploadImage}
                disabled={ocrLoading}
                style={{ display: 'none' }}
              />
            </label>
            <button className={styles.editLinkBtn} onClick={startEditing}>or add items manually</button>
          </div>
        </div>
      )}

      {receipt.category_breakdown.length > 0 && (
        <div className={styles.section}>
          <h3>Category Breakdown</h3>
          <div className={styles.breakdown}>
            {receipt.category_breakdown.map((cat, idx) => (
              <div key={idx} className={styles.breakdownRow}>
                <span className={styles.breakdownDot} style={{ background: cat.category_color || 'var(--color-border)' }} />
                <span className={styles.breakdownName}>{cat.category_name || 'Uncategorized'}</span>
                <span className={styles.breakdownAmt}>${parseFloat(cat.amount).toFixed(2)}</span>
                <div className={styles.breakdownBarWrap}>
                  <div
                    className={styles.breakdownBarFill}
                    style={{
                      width: `${Math.min(100, (parseFloat(cat.amount) / parseFloat(receipt.total_amount)) * 100)}%`,
                      background: cat.category_color || 'var(--color-primary)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {receipt.notes && (
        <div className={styles.section}>
          <h3>Notes</h3>
          <p className={styles.notes}>{receipt.notes}</p>
        </div>
      )}

      <div className={styles.section}>
        <CommentThread
          entityType="receipt"
          entityId={receipt.id}
          householdId={receipt.household}
        />
      </div>
    </div>
  )
}
