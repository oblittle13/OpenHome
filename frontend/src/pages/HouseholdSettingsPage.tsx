import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useHousehold } from '@/contexts/HouseholdContext'
import toast from 'react-hot-toast'
import styles from './HouseholdSettingsPage.module.css'

export function HouseholdSettingsPage() {
  const { currentHousehold, households, createHousehold, leaveHousehold, fetchHouseholds } = useHousehold()
  const navigate = useNavigate()
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', color: '#0F766E' })
  const [isLoading, setIsLoading] = useState(false)

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name) return
    setIsLoading(true)
    try {
      const h = await createHousehold(form)
      toast.success('Household created!')
      fetchHouseholds()
      setShowCreate(false)
      setForm({ name: '', description: '', color: '#0F766E' })
    } catch { toast.error('Failed to create household') } finally { setIsLoading(false) }
  }

  const handleLeave = async (id: number) => {
    if (!confirm('Are you sure you want to leave this household?')) return
    try {
      await leaveHousehold(id)
      toast.success('Left household')
      fetchHouseholds()
    } catch { toast.error('Failed to leave household') }
  }

  return (
    <div className={styles.page}>
      <h1>Household Settings</h1>
      <div className={styles.section}>
        <h2>Your Households</h2>
        <div className={styles.list}>
          {households.map(h => (
            <div key={h.id} className={`${styles.card} ${currentHousehold?.id === h.id ? styles.active : ''}`} style={{ borderTopColor: h.color }}>
              <span className={styles.dot} style={{ background: h.color }} />
              <div className={styles.info}>
                <span className={styles.name}>{h.name}</span>
                <span className={styles.meta}>{h.member_count || 0} members · {h.current_user_role}</span>
              </div>
              {h.current_user_role !== 'owner' && (
                <button className={styles.leaveBtn} onClick={() => handleLeave(h.id)}>Leave</button>
              )}
            </div>
          ))}
        </div>
        <button className={styles.createBtn} onClick={() => setShowCreate(true)}>+ Create Household</button>
      </div>
      {showCreate && (
        <div className={styles.modal}>
          <div className={styles.modalContent}>
            <h2>Create Household</h2>
            <form onSubmit={handleCreate}>
              <div className={styles.field}><label>Name *</label><input type="text" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required /></div>
              <div className={styles.field}><label>Description</label><input type="text" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} /></div>
              <div className={styles.field}><label>Color</label><input type="color" value={form.color} onChange={e => setForm(p => ({ ...p, color: e.target.value }))} className={styles.colorPicker} /></div>
              <div className={styles.actions}>
                <button type="button" className={styles.cancelBtn} onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className={styles.saveBtn} disabled={isLoading}>{isLoading ? 'Creating...' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
