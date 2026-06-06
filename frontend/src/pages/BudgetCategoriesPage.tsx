import { useState, useEffect } from 'react'
import { useHousehold } from '@/contexts/HouseholdContext'
import { budgetService } from '@/services/budgetService'
import type { BudgetCategory } from '@/types'
import toast from 'react-hot-toast'
import styles from './BudgetCategoriesPage.module.css'

export function BudgetCategoriesPage() {
  const { currentHousehold } = useHousehold()
  const [categories, setCategories] = useState<Awaited<ReturnType<typeof budgetService.getCategories>>['results']>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState({ name: '', description: '', color: '#0F766E', monthly_limit: '' })
  const canEdit = currentHousehold?.current_user_role !== 'viewer'

  useEffect(() => {
    if (!currentHousehold) {
      setCategories([])
      setIsLoading(false)
      return
    }
    const fetch = async () => {
      setIsLoading(true)
      try {
        const data = await budgetService.getCategories({ household: currentHousehold.id })
        setCategories(data.results)
      } finally { setIsLoading(false) }
    }
    fetch()
  }, [currentHousehold])

  const openCreate = () => {
    setEditingId(null)
    setForm({ name: '', description: '', color: '#0F766E', monthly_limit: '' })
    setShowModal(true)
  }

  const openEdit = (category: BudgetCategory) => {
    setEditingId(category.id)
    setForm({
      name: category.name,
      description: category.description || '',
      color: category.color,
      monthly_limit: category.monthly_limit,
    })
    setShowModal(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !form.name) return
    try {
      if (editingId) {
        const category = await budgetService.updateCategory(editingId, { household: currentHousehold.id, name: form.name, description: form.description, color: form.color, monthly_limit: form.monthly_limit || '0' })
        setCategories(prev => prev.map(item => item.id === editingId ? category : item))
        toast.success('Category updated!')
      } else {
        const category = await budgetService.createCategory({ household: currentHousehold.id, name: form.name, description: form.description, color: form.color, monthly_limit: form.monthly_limit || '0' })
        setCategories(prev => [...prev, category])
        toast.success('Category created!')
      }
      setShowModal(false)
      setForm({ name: '', description: '', color: '#0F766E', monthly_limit: '' })
      setEditingId(null)
    } catch { toast.error('Failed to save category') }
  }

  const handleDelete = async (category: BudgetCategory) => {
    if (!confirm(`Delete "${category.name}"?`)) return
    try {
      await budgetService.deleteCategory(category.id)
      setCategories(prev => prev.filter(item => item.id !== category.id))
      toast.success('Category deleted')
    } catch {
      toast.error('Failed to delete category')
    }
  }

  if (isLoading) return <div className={styles.loading}>Loading...</div>
  if (!currentHousehold) return <div className={styles.empty}>Create or select a household to manage budget categories.</div>

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Budget Categories</h1>
        {canEdit && <button className={styles.createBtn} onClick={openCreate}>+ New Category</button>}
      </div>
      {categories.length === 0 ? (
        <div className={styles.empty}>No categories yet. Create one!</div>
      ) : (
        <div className={styles.grid}>
          {categories.map(cat => (
            <div key={cat.id} className={styles.card} style={{ borderTopColor: cat.color }}>
              <div className={styles.cardHeader}>
                <span className={styles.dot} style={{ background: cat.color }} />
                <h3>{cat.name}</h3>
                {canEdit && <div className={styles.cardActions}>
                  <button type="button" onClick={() => openEdit(cat)}>Edit</button>
                  <button type="button" className={styles.deleteBtn} onClick={() => handleDelete(cat)}>Delete</button>
                </div>}
              </div>
              {cat.description && <p className={styles.desc}>{cat.description}</p>}
              <div className={styles.amounts}>
                <span>Budget: ${parseFloat(cat.monthly_limit || '0').toFixed(2)}</span>
                <span>Spending: ${parseFloat(cat.current_spending || '0').toFixed(2)}</span>
              </div>
              <div className={styles.progressBar}>
                <div className={styles.progress} style={{ width: `${Math.min(cat.percent_used, 100)}%`, background: cat.percent_used > 90 ? 'var(--color-error)' : cat.percent_used > 70 ? 'var(--color-warning)' : cat.color }} />
              </div>
            </div>
          ))}
        </div>
      )}
      {showModal && (
        <div className={styles.modal}>
          <div className={styles.modalContent}>
            <h2>{editingId ? 'Edit Category' : 'Create Category'}</h2>
            <form onSubmit={handleSubmit}>
              <div className={styles.field}><label>Name *</label><input type="text" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required /></div>
              <div className={styles.field}><label>Description</label><input type="text" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} /></div>
              <div className={styles.row}>
                <div className={styles.field}><label>Monthly Budget</label><input type="number" value={form.monthly_limit} onChange={e => setForm(p => ({ ...p, monthly_limit: e.target.value }))} step="0.01" min="0" /></div>
                <div className={styles.field}><label>Color</label><input type="color" value={form.color} onChange={e => setForm(p => ({ ...p, color: e.target.value }))} className={styles.colorPicker} /></div>
              </div>
              <div className={styles.actions}>
                <button type="button" className={styles.cancelBtn} onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className={styles.saveBtn}>{editingId ? 'Save' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
