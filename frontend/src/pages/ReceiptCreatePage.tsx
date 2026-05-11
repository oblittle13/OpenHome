import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useHousehold } from '@/contexts/HouseholdContext'
import { receiptService } from '@/services/receiptService'
import { budgetService } from '@/services/budgetService'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import styles from './ReceiptCreatePage.module.css'
import type { BudgetCategory } from '@/types'

interface LineItemForm {
  name: string
  quantity: string
  unit_price: string
  category?: number | null
}

export function ReceiptCreatePage() {
  const { id } = useParams()
  const { currentHousehold } = useHousehold()
  const navigate = useNavigate()
  const isEditing = Boolean(id)

  const [form, setForm] = useState({ merchant: '', purchase_date: format(new Date(), 'yyyy-MM-dd'), total_amount: '', tax_amount: '0', tip_amount: '0', notes: '' })
  const [lineItems, setLineItems] = useState<LineItemForm[]>([{ name: '', quantity: '1', unit_price: '' }])
  const [categories, setCategories] = useState<BudgetCategory[]>([])
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (!currentHousehold) return
    budgetService.getCategories({ household: currentHousehold.id, is_active: true })
      .then(d => setCategories(d.results || []))
      .catch(() => {})

    if (id) {
      receiptService.getById(parseInt(id)).then(r => {
        setForm({ merchant: r.merchant, purchase_date: r.purchase_date, total_amount: r.total_amount, tax_amount: r.tax_amount || '0', tip_amount: r.tip_amount || '0', notes: r.notes || '' })
        setLineItems(r.line_items.length > 0
          ? r.line_items.map(i => ({ name: i.name, quantity: i.quantity, unit_price: i.unit_price, category: i.category }))
          : [{ name: '', quantity: '1', unit_price: '' }]
        )
      }).catch(() => {})
    }
  }, [currentHousehold, id])

  const addLineItem = () => setLineItems(prev => [...prev, { name: '', quantity: '1', unit_price: '' }])
  const removeLineItem = (i: number) => setLineItems(prev => prev.filter((_, idx) => idx !== i))
  const updateLineItem = (i: number, field: keyof LineItemForm, value: string) => setLineItems(prev => prev.map((item, idx) => idx === i ? { ...item, [field]: value } : item))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !form.merchant || !form.total_amount) return
    setIsLoading(true)
    try {
      const validItems = lineItems.filter(i => i.name && i.unit_price).map(i => ({
        name: i.name,
        quantity: i.quantity,
        unit_price: i.unit_price,
        category: i.category,
      }))
      const data = {
        household: currentHousehold.id,
        merchant: form.merchant,
        purchase_date: form.purchase_date,
        total_amount: form.total_amount,
        tax_amount: form.tax_amount,
        tip_amount: form.tip_amount,
        notes: form.notes,
        line_items_data: validItems,
      }
      if (isEditing) {
        await receiptService.update(parseInt(id!), data)
        toast.success('Receipt updated!')
      } else {
        await receiptService.create(data)
        toast.success('Receipt added!')
      }
      navigate('/receipts')
    } catch { toast.error('Failed to save receipt') } finally { setIsLoading(false) }
  }

  return (
    <div className={styles.page}>
      <button className={styles.backBtn} onClick={() => navigate('/receipts')}>← Back</button>
      <h1>{isEditing ? 'Edit Receipt' : 'Add Receipt'}</h1>
      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.row}>
          <div className={styles.field}><label>Merchant *</label><input type="text" value={form.merchant} onChange={e => setForm(p => ({ ...p, merchant: e.target.value }))} required /></div>
          <div className={styles.field}><label>Date *</label><input type="date" value={form.purchase_date} onChange={e => setForm(p => ({ ...p, purchase_date: e.target.value }))} required /></div>
        </div>
        <div className={styles.row}>
          <div className={styles.field}><label>Total Amount *</label><input type="number" step="0.01" value={form.total_amount} onChange={e => setForm(p => ({ ...p, total_amount: e.target.value }))} required /></div>
          <div className={styles.field}><label>Tax</label><input type="number" step="0.01" value={form.tax_amount} onChange={e => setForm(p => ({ ...p, tax_amount: e.target.value }))} /></div>
          <div className={styles.field}><label>Tip</label><input type="number" step="0.01" value={form.tip_amount} onChange={e => setForm(p => ({ ...p, tip_amount: e.target.value }))} /></div>
        </div>
        <div className={styles.field}><label>Notes</label><textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} rows={2} /></div>

        <div className={styles.section}>
          <h3>Line Items</h3>
          {lineItems.map((item, i) => (
            <div key={i} className={styles.lineItemRow}>
              <div className={styles.field}><label>Item</label><input type="text" value={item.name} onChange={e => updateLineItem(i, 'name', e.target.value)} placeholder="Name" /></div>
              <div className={styles.field}><label>Category</label>
                <select value={item.category || ''} onChange={e => updateLineItem(i, 'category', e.target.value)}>
                  <option value="">Select...</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className={styles.field}><label>Qty</label><input type="number" value={item.quantity} onChange={e => updateLineItem(i, 'quantity', e.target.value)} min="0" /></div>
              <div className={styles.field}><label>Unit Price</label><input type="number" step="0.01" value={item.unit_price} onChange={e => updateLineItem(i, 'unit_price', e.target.value)} /></div>
              <button type="button" className={styles.removeBtn} onClick={() => removeLineItem(i)}>×</button>
            </div>
          ))}
          <button type="button" className={styles.addBtn} onClick={addLineItem}>+ Add Item</button>
        </div>

        <button type="submit" className={styles.submitBtn} disabled={isLoading}>{isLoading ? 'Saving...' : isEditing ? 'Update Receipt' : 'Add Receipt'}</button>
      </form>
    </div>
  )
}