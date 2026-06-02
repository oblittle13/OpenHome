import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { receiptService, BatchCategoryData } from '@/services/receiptService'
import { budgetService } from '@/services/budgetService'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import type { ReceiptComment, BudgetCategory } from '@/types'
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
  const [comments, setComments] = useState<ReceiptComment[]>([])
  const [newComment, setNewComment] = useState('')
  const [selectedItems, setSelectedItems] = useState<number[]>([])
  const [showCategoryPicker, setShowCategoryPicker] = useState(false)
  const [ocrLoading, setOcrLoading] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editForm, setEditForm] = useState<ReceiptEdit | null>(null)
  const [editItems, setEditItems] = useState<LineItemEdit[]>([])
  const [newItem, setNewItem] = useState<LineItemEdit>({ name: '', quantity: '1', unit_price: '', category: null })
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!id) return
    let mounted = true
    const fetch = async () => {
      setIsLoading(true)
      try {
        const receiptId = parseInt(id)
        if (isNaN(receiptId)) {
          throw new Error('Invalid receipt ID')
        }
        const receiptData = await receiptService.getById(receiptId)
        if (!mounted) return
        setReceipt(receiptData)
        
        const categoriesData = await budgetService.getCategories()
        if (mounted) setCategories(categoriesData.results || [])
        
        const commentsData = await receiptService.getComments(receiptId)
        if (mounted) setComments(commentsData)
        
      } catch (err) {
        console.error('Failed to load receipt:', err)
        if (mounted) {
          navigate('/receipts')
        }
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

  const handleBatchAssignCategory = async (categoryId: number | null) => {
    if (selectedItems.length === 0) return
    try {
      const data: BatchCategoryData = { line_item_ids: selectedItems, category_id: categoryId }
      await receiptService.batchAssignCategory(data)
      const updated = await receiptService.getById(parseInt(id!))
      setReceipt(updated)
      setSelectedItems([])
      setShowCategoryPicker(false)
      toast.success(`Assigned ${categoryId ? 'category' : 'uncategorized'} to ${selectedItems.length} item(s)`)
    } catch {
      toast.error('Failed to assign category')
    }
  }

  const handleDeleteItem = async (itemId: number) => {
    if (!receipt) return
    const updatedItems = editItems.filter(i => i.id !== itemId)
    setEditItems(updatedItems)
    toast.success('Item removed')
  }

  const handleAddComment = async () => {
    if (!newComment.trim() || !receipt) return
    try {
      const comment = await receiptService.createComment({ receipt: receipt.id, content: newComment })
      setComments(prev => [...prev, comment])
      setNewComment('')
    } catch {
      toast.error('Failed to add comment')
    }
  }

  const handleDeleteComment = async (commentId: number) => {
    try {
      await receiptService.deleteComment(commentId)
      setComments(prev => prev.filter(c => c.id !== commentId))
      toast.success('Comment deleted')
    } catch {
      toast.error('Failed to delete comment')
    }
  }

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !receipt) return
    setOcrLoading(true)
    try {
      await receiptService.uploadImage({ receipt: receipt.id, image: file })
      await receiptService.processOcr(receipt.id)
      const updated = await receiptService.getById(receipt.id)
      setReceipt(updated)
      toast.success('Receipt scanned!')
    } catch {
      toast.error('OCR failed')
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

  if (isEditing && editForm) {
    return (
      <div className={styles.page}>
        <button className={styles.backBtn} onClick={cancelEditing}>← Back</button>
        <div className={styles.header}>
          <h1>Edit Receipt</h1>
          <div className={styles.headerActions}>
            <button className={styles.cancelBtn} onClick={cancelEditing}>Cancel</button>
            <button className={styles.saveBtn} onClick={saveEditing}>Save Changes</button>
          </div>
        </div>

        <div className={styles.editSection}>
          <h3>Receipt Details</h3>
          <div className={styles.row}>
            <div className={styles.field}><label>Merchant</label><input type="text" value={editForm.merchant} onChange={e => setEditForm(p => p ? { ...p, merchant: e.target.value } : null)} /></div>
            <div className={styles.field}><label>Date</label><input type="date" value={editForm.purchase_date} onChange={e => setEditForm(p => p ? { ...p, purchase_date: e.target.value } : null)} /></div>
          </div>
          <div className={styles.row}>
            <div className={styles.field}><label>Total</label><input type="number" step="0.01" value={editForm.total_amount} onChange={e => setEditForm(p => p ? { ...p, total_amount: e.target.value } : null)} /></div>
            <div className={styles.field}><label>Tax</label><input type="number" step="0.01" value={editForm.tax_amount} onChange={e => setEditForm(p => p ? { ...p, tax_amount: e.target.value } : null)} /></div>
            <div className={styles.field}><label>Tip</label><input type="number" step="0.01" value={editForm.tip_amount} onChange={e => setEditForm(p => p ? { ...p, tip_amount: e.target.value } : null)} /></div>
          </div>
          <div className={styles.field}><label>Notes</label><textarea value={editForm.notes} onChange={e => setEditForm(p => p ? { ...p, notes: e.target.value } : null)} rows={2} /></div>
        </div>

        <div className={styles.editSection}>
          <h3>Line Items</h3>
          {editItems.map((item, idx) => (
            <div key={item.id || idx} className={styles.editItemRow}>
              <div className={styles.field}><label>Item</label><input type="text" value={item.name} onChange={e => updateEditItem(idx, 'name', e.target.value)} placeholder="Name" /></div>
              <div className={styles.field}><label>Category</label>
                <select value={item.category || ''} onChange={e => updateEditItem(idx, 'category', e.target.value ? parseInt(e.target.value) : null)}>
                  <option value="">Select...</option>
                  {categories.filter(c => c.is_active).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className={styles.field}><label>Qty</label><input type="number" value={item.quantity} onChange={e => updateEditItem(idx, 'quantity', e.target.value)} /></div>
              <div className={styles.field}><label>Price</label><input type="number" step="0.01" value={item.unit_price} onChange={e => updateEditItem(idx, 'unit_price', e.target.value)} /></div>
              <button type="button" className={styles.removeBtn} onClick={() => handleDeleteItem(item.id!)} title="Remove item">×</button>
            </div>
          ))}
          <div className={styles.newItemRow}>
            <div className={styles.field}><label>New Item</label><input type="text" value={newItem.name} onChange={e => setNewItem(p => ({ ...p, name: e.target.value }))} placeholder="Name" /></div>
            <div className={styles.field}><label>Category</label>
              <select value={newItem.category || ''} onChange={e => setNewItem(p => ({ ...p, category: e.target.value ? parseInt(e.target.value) : null }))}>
                <option value="">Select...</option>
                {categories.filter(c => c.is_active).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className={styles.field}><label>Qty</label><input type="number" value={newItem.quantity} onChange={e => setNewItem(p => ({ ...p, quantity: e.target.value }))} /></div>
            <div className={styles.field}><label>Price</label><input type="number" step="0.01" value={newItem.unit_price} onChange={e => setNewItem(p => ({ ...p, unit_price: e.target.value }))} /></div>
            <button type="button" className={styles.addBtn} onClick={() => {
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

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <button className={styles.backBtn} onClick={() => navigate('/receipts')}>← Back</button>
        <button className={styles.editBtn} onClick={startEditing}>Edit Receipt</button>
      </div>
      <div className={styles.header}>
        <div>
          <h1>{receipt.merchant}</h1>
          <span className={styles.date}>{format(new Date(receipt.purchase_date), 'MMMM d, yyyy')}</span>
        </div>
        <div className={styles.amount}>
          <span className={styles.total}>${parseFloat(receipt.total_amount).toFixed(2)}</span>
          <span className={styles.subAmounts}>Tax: ${parseFloat(receipt.tax_amount || '0').toFixed(2)} | Tip: ${parseFloat(receipt.tip_amount || '0').toFixed(2)}</span>
        </div>
      </div>
      <div className={styles.meta}>
        <span>Paid by: {receipt.paid_by_name || 'Unknown'}</span>
      </div>

      {unallocatedTotal > 0 && (
        <div className={styles.alertBanner}>
          <span>${unallocatedTotal.toFixed(2)} unallocated</span>
          {selectedItems.length > 0 && (
            <button className={styles.assignBtn} onClick={() => setShowCategoryPicker(true)}>
              Assign {selectedItems.length} selected
            </button>
          )}
        </div>
      )}

      {selectedItems.length > 0 && (
        <div className={styles.selectionBar}>
          <span>{selectedItems.length} selected</span>
          <div className={styles.selectionActions}>
            <button className={styles.actionBtn} onClick={handleSelectAll}>
              {selectedItems.length === receipt.line_items.length ? 'Deselect All' : 'Select All'}
            </button>
            <button className={styles.actionBtn} onClick={() => setSelectedItems([])}>Clear</button>
            <button className={styles.actionBtnPrimary} onClick={() => setShowCategoryPicker(true)}>Assign Category</button>
          </div>
        </div>
      )}

      {showCategoryPicker && (
        <div className={styles.categoryPicker}>
          <h4>Select Category</h4>
          <div className={styles.categoryList}>
            <button className={styles.categoryOption} onClick={() => handleBatchAssignCategory(null)}>
              <span className={styles.categoryDot} style={{ background: 'var(--color-border)' }} />
              <span>Uncategorized</span>
            </button>
            {categories.filter(c => c.is_active).map(cat => (
              <button key={cat.id} className={styles.categoryOption} onClick={() => handleBatchAssignCategory(cat.id)}>
                <span className={styles.categoryDot} style={{ background: cat.color }} />
                <span>{cat.name}</span>
              </button>
            ))}
          </div>
          <button className={styles.closePicker} onClick={() => setShowCategoryPicker(false)}>Cancel</button>
        </div>
      )}

      {receipt.line_items.length > 0 && (
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h3>Line Items</h3>
            <label className={styles.uploadBtn}>
              {ocrLoading ? 'Processing...' : '📷 Upload for OCR'}
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleUploadImage} disabled={ocrLoading} style={{ display: 'none' }} />
            </label>
          </div>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.checkboxCol}><input type="checkbox" checked={selectedItems.length === receipt.line_items.length} onChange={handleSelectAll} /></th>
                <th>Item</th>
                <th>Category</th>
                <th>Qty</th>
                <th>Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {receipt.line_items.map(item => (
                <tr key={item.id} className={!item.category ? styles.unallocatedRow : ''}>
                  <td className={styles.checkboxCol}><input type="checkbox" checked={selectedItems.includes(item.id)} onChange={() => handleItemSelect(item.id)} /></td>
                  <td>{item.name}</td>
                  <td>
                    {item.category ? (
                      <span className={styles.categoryBadge} style={{ background: item.category_color || 'var(--color-border)' }}>{item.category_name}</span>
                    ) : (
                      <span className={styles.uncategorized}>Uncategorized</span>
                    )}
                  </td>
                  <td>{item.quantity}</td>
                  <td>${parseFloat(item.unit_price).toFixed(2)}</td>
                  <td>${parseFloat(item.total_price).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className={styles.totals}>
            <span>Items Total: ${parseFloat(receipt.line_items_total || '0').toFixed(2)}</span>
            <span>Allocated: ${parseFloat(receipt.allocated_total || '0').toFixed(2)}</span>
            <span>Unallocated: ${unallocatedTotal.toFixed(2)}</span>
          </div>
        </div>
      )}

      {receipt.category_breakdown.length > 0 && (
        <div className={styles.section}>
          <h3>Category Breakdown</h3>
          {receipt.category_breakdown.map((cat, idx) => (
            <div key={idx} className={styles.breakdownItem}>
              <span className={styles.categoryDot} style={{ background: cat.category_color || 'var(--color-border)' }} />
              <span className={styles.breakdownName}>{cat.category_name || 'Uncategorized'}</span>
              <span className={styles.breakdownAmount}>${parseFloat(cat.amount).toFixed(2)}</span>
              <div className={styles.breakdownBar}>
                <div className={styles.breakdownBarFill} style={{ width: `${(parseFloat(cat.amount) / parseFloat(receipt.total_amount)) * 100}%`, background: cat.category_color || 'var(--color-border)' }} />
              </div>
            </div>
          ))}
        </div>
      )}

      <div className={styles.section}>
        <h3>Comments ({comments.length})</h3>
        <div className={styles.commentsList}>
          {comments.length === 0 ? (
            <p className={styles.noComments}>No comments yet.</p>
          ) : (
            comments.map(comment => (
              <div key={comment.id} className={styles.comment}>
                <div className={styles.commentHeader}>
                  <span className={styles.commentAuthor}>{comment.author_name}</span>
                  <span className={styles.commentDate}>{format(new Date(comment.created_at), 'MMM d, h:mm a')}</span>
                  <button className={styles.deleteCommentBtn} onClick={() => handleDeleteComment(comment.id)} title="Delete comment">×</button>
                </div>
                <p className={styles.commentContent}>{comment.content}</p>
              </div>
            ))
          )}
        </div>
        <div className={styles.commentForm}>
          <textarea placeholder="Add a comment..." value={newComment} onChange={e => setNewComment(e.target.value)} className={styles.commentInput} rows={2} />
          <button className={styles.commentBtn} onClick={handleAddComment} disabled={!newComment.trim()}>Post</button>
        </div>
      </div>

      {receipt.notes && (
        <div className={styles.section}>
          <h3>Notes</h3>
          <p className={styles.notes}>{receipt.notes}</p>
        </div>
      )}
    </div>
  )
}
