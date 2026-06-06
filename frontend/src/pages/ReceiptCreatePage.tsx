import { useState, useEffect, useRef } from 'react'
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
  const scanInputRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState({
    merchant: '',
    purchase_date: format(new Date(), 'yyyy-MM-dd'),
    total_amount: '',
    tax_amount: '0',
    tip_amount: '0',
    notes: '',
  })
  const [lineItems, setLineItems] = useState<LineItemForm[]>([{ name: '', quantity: '1', unit_price: '' }])
  const [categories, setCategories] = useState<BudgetCategory[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [isScanning, setIsScanning] = useState(false)

  useEffect(() => {
    if (!currentHousehold) return
    budgetService.getCategories({ household: currentHousehold.id, is_active: true })
      .then(d => setCategories(d.results || []))
      .catch(() => {})

    if (id) {
      receiptService.getById(parseInt(id)).then(r => {
        setForm({
          merchant: r.merchant,
          purchase_date: r.purchase_date,
          total_amount: r.total_amount,
          tax_amount: r.tax_amount || '0',
          tip_amount: r.tip_amount || '0',
          notes: r.notes || '',
        })
        setLineItems(r.line_items.length > 0
          ? r.line_items.map(i => ({ name: i.name, quantity: i.quantity, unit_price: i.unit_price, category: i.category }))
          : [{ name: '', quantity: '1', unit_price: '' }]
        )
      }).catch(() => {})
    }
  }, [currentHousehold, id])

  const handleScanImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsScanning(true)
    try {
      const result = await receiptService.scanImage(file)
      let filled = false

      if (result.merchant) {
        setForm(p => ({ ...p, merchant: result.merchant }))
        filled = true
      }
      if (result.total) {
        setForm(p => ({ ...p, total_amount: result.total! }))
        filled = true
      }
      if (result.tax) {
        setForm(p => ({ ...p, tax_amount: result.tax! }))
      }
      if (result.line_items.length > 0) {
        setLineItems(result.line_items.map(item => ({
          name: item.name,
          quantity: item.quantity,
          unit_price: item.unit_price,
        })))
        filled = true
      }

      if (filled) {
        toast.success('Receipt scanned! Review and adjust below.')
      } else {
        toast('Could not read receipt clearly. Fill in manually.', { icon: '⚠️' })
      }
    } catch {
      toast.error('Scan failed. Please enter details manually.')
    } finally {
      setIsScanning(false)
      if (scanInputRef.current) scanInputRef.current.value = ''
    }
  }

  const addLineItem = () => setLineItems(prev => [...prev, { name: '', quantity: '1', unit_price: '' }])
  const removeLineItem = (i: number) => setLineItems(prev => prev.filter((_, idx) => idx !== i))
  const updateLineItem = (i: number, field: keyof LineItemForm, value: string) =>
    setLineItems(prev => prev.map((item, idx) => idx === i ? { ...item, [field]: value } : item))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !form.merchant || !form.total_amount) return
    setIsLoading(true)
    try {
      const validItems = lineItems
        .filter(i => i.name && i.unit_price)
        .map(i => ({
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
        const created = await receiptService.create(data)
        toast.success('Receipt added!')
        navigate(`/receipts/${created.id}`)
        return
      }
      navigate('/receipts')
    } catch {
      toast.error('Failed to save receipt')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className={styles.page}>
      <button className={styles.backBtn} onClick={() => navigate('/receipts')}>← Back</button>
      <h1>{isEditing ? 'Edit Receipt' : 'Add Receipt'}</h1>

      {!isEditing && (
        <div className={styles.scanSection}>
          <label className={`${styles.scanBtn} ${isScanning ? styles.scanning : ''}`}>
            {isScanning ? (
              <>
                <span className={styles.scanSpinner}>⏳</span>
                <span className={styles.scanLabel}>Scanning receipt...</span>
              </>
            ) : (
              <>
                <span className={styles.scanIcon}>📷</span>
                <span className={styles.scanLabel}>Scan Receipt</span>
                <span className={styles.scanHint}>Take a photo or upload an image to auto-fill</span>
              </>
            )}
            <input
              ref={scanInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleScanImage}
              disabled={isScanning}
              style={{ display: 'none' }}
            />
          </label>
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.formCard}>
          <h3 className={styles.sectionTitle}>Receipt Details</h3>
          <div className={styles.row}>
            <div className={styles.field}>
              <label>Merchant *</label>
              <input
                type="text"
                value={form.merchant}
                onChange={e => setForm(p => ({ ...p, merchant: e.target.value }))}
                placeholder="e.g. Safeway"
                required
              />
            </div>
            <div className={styles.field}>
              <label>Date *</label>
              <input
                type="date"
                value={form.purchase_date}
                onChange={e => setForm(p => ({ ...p, purchase_date: e.target.value }))}
                required
              />
            </div>
          </div>
          <div className={styles.row}>
            <div className={styles.field}>
              <label>Total *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.total_amount}
                onChange={e => setForm(p => ({ ...p, total_amount: e.target.value }))}
                placeholder="0.00"
                required
              />
            </div>
            <div className={styles.field}>
              <label>Tax</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.tax_amount}
                onChange={e => setForm(p => ({ ...p, tax_amount: e.target.value }))}
                placeholder="0.00"
              />
            </div>
            <div className={styles.field}>
              <label>Tip</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.tip_amount}
                onChange={e => setForm(p => ({ ...p, tip_amount: e.target.value }))}
                placeholder="0.00"
              />
            </div>
          </div>
          <div className={styles.field}>
            <label>Notes</label>
            <textarea
              value={form.notes}
              onChange={e => setForm(p => ({ ...p, notes: e.target.value }))}
              rows={2}
              placeholder="Optional notes..."
            />
          </div>
        </div>

        <div className={styles.formCard}>
          <h3 className={styles.sectionTitle}>Line Items</h3>
          {lineItems.map((item, i) => (
            <div key={i} className={styles.lineItemRow}>
              <div className={styles.lineItemNameField}>
                <label>Item</label>
                <input
                  type="text"
                  value={item.name}
                  onChange={e => updateLineItem(i, 'name', e.target.value)}
                  placeholder="Item name"
                />
              </div>
              <div className={styles.lineItemSmallField}>
                <label>Qty</label>
                <input
                  type="number"
                  value={item.quantity}
                  onChange={e => updateLineItem(i, 'quantity', e.target.value)}
                  min="0"
                  step="0.01"
                />
              </div>
              <div className={styles.lineItemSmallField}>
                <label>Price</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={item.unit_price}
                  onChange={e => updateLineItem(i, 'unit_price', e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className={styles.lineItemCatField}>
                <label>Category</label>
                <select
                  value={item.category || ''}
                  onChange={e => updateLineItem(i, 'category', e.target.value)}
                >
                  <option value="">None</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <button
                type="button"
                className={styles.removeBtn}
                onClick={() => removeLineItem(i)}
                title="Remove item"
              >
                ×
              </button>
            </div>
          ))}
          {lineItems.length > 0 && (
            <div className={styles.lineItemsTotal}>
              Total items: ${lineItems.reduce((sum, item) => {
                const qty = parseFloat(item.quantity) || 0
                const price = parseFloat(item.unit_price) || 0
                return sum + qty * price
              }, 0).toFixed(2)}
            </div>
          )}
          <button type="button" className={styles.addBtn} onClick={addLineItem}>+ Add Item</button>
        </div>

        <button type="submit" className={styles.submitBtn} disabled={isLoading || isScanning}>
          {isLoading ? 'Saving...' : isEditing ? 'Update Receipt' : 'Add Receipt'}
        </button>
      </form>
    </div>
  )
}
