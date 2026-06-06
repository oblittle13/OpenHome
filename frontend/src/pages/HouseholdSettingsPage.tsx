import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useHousehold } from '@/contexts/HouseholdContext'
import { householdService } from '@/services/householdService'
import toast from 'react-hot-toast'
import styles from './HouseholdSettingsPage.module.css'

interface PendingInvite {
  household: string
  household_id: number
  role: string
  token: string
  expires_at: string
}

export function HouseholdSettingsPage() {
  const {
    currentHousehold,
    households,
    createHousehold,
    updateHousehold,
    deleteHousehold,
    leaveHousehold,
    setCurrentHousehold,
    fetchHouseholds,
  } = useHousehold()
  const navigate = useNavigate()
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ name: '', description: '', color: '#0F766E' })
  const [editForm, setEditForm] = useState({ name: '', description: '', color: '#0F766E' })
  const [pendingInvites, setPendingInvites] = useState<PendingInvite[]>([])
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (currentHousehold) {
      setEditForm({
        name: currentHousehold.name,
        description: currentHousehold.description || '',
        color: currentHousehold.color,
      })
    }
  }, [currentHousehold])

  useEffect(() => {
    householdService.getPendingInvites().then(setPendingInvites).catch(() => setPendingInvites([]))
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name) return
    setIsLoading(true)
    try {
      await createHousehold(form)
      toast.success('Household created')
      setShowCreate(false)
      setForm({ name: '', description: '', color: '#0F766E' })
    } catch {
      toast.error('Failed to create household')
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold) return
    setIsLoading(true)
    try {
      await updateHousehold(currentHousehold.id, editForm)
      toast.success('Household updated')
    } catch {
      toast.error('Failed to update household')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!currentHousehold || !confirm(`Delete ${currentHousehold.name}? This cannot be undone.`)) return
    setIsLoading(true)
    try {
      await deleteHousehold(currentHousehold.id)
      toast.success('Household deleted')
    } catch {
      toast.error('Failed to delete household')
    } finally {
      setIsLoading(false)
    }
  }

  const handleLeave = async (id: number, name: string) => {
    if (!confirm(`Leave ${name}?`)) return
    try {
      await leaveHousehold(id)
      toast.success(`Left ${name}`)
    } catch {
      toast.error('Failed to leave household')
    }
  }

  const handleInvite = async (invite: PendingInvite, action: 'accept' | 'decline') => {
    try {
      if (action === 'accept') {
        await householdService.acceptGlobalInvite(invite.token)
        await fetchHouseholds()
        toast.success(`Joined ${invite.household}`)
      } else {
        await householdService.declineGlobalInvite(invite.token)
        toast.success(`Declined invitation to ${invite.household}`)
      }
      setPendingInvites((current) => current.filter((item) => item.token !== invite.token))
    } catch {
      toast.error(`Failed to ${action} invitation`)
    }
  }

  const selectHousehold = (index: number) => {
    setCurrentHousehold(households[index])
  }

  const canEdit = currentHousehold?.current_user_role === 'owner' || currentHousehold?.current_user_role === 'admin'

  return (
    <div className={styles.page}>
      <h1>Household Settings</h1>

      {pendingInvites.length > 0 && (
        <section className={styles.section}>
          <h2>Pending Invitations</h2>
          <div className={styles.inviteList}>
            {pendingInvites.map((invite) => (
              <div key={invite.token} className={styles.inviteCard}>
                <div className={styles.info}>
                  <span className={styles.name}>{invite.household}</span>
                  <span className={styles.meta}>Invited as {invite.role}</span>
                </div>
                <div className={styles.inlineActions}>
                  <button className={styles.saveBtn} onClick={() => handleInvite(invite, 'accept')}>Accept</button>
                  <button className={styles.cancelBtn} onClick={() => handleInvite(invite, 'decline')}>Decline</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {currentHousehold && canEdit && (
        <section className={styles.section}>
          <h2>Current Household</h2>
          <form className={styles.settingsForm} onSubmit={handleUpdate}>
            <div className={styles.field}>
              <label htmlFor="household-name">Name</label>
              <input
                id="household-name"
                value={editForm.name}
                onChange={(e) => setEditForm((current) => ({ ...current, name: e.target.value }))}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="household-description">Description</label>
              <textarea
                id="household-description"
                value={editForm.description}
                onChange={(e) => setEditForm((current) => ({ ...current, description: e.target.value }))}
                rows={3}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="household-color">Color</label>
              <input
                id="household-color"
                type="color"
                value={editForm.color}
                onChange={(e) => setEditForm((current) => ({ ...current, color: e.target.value }))}
                className={styles.colorPicker}
              />
            </div>
            <div className={styles.inlineActions}>
              <button type="submit" className={styles.saveBtn} disabled={isLoading}>Save Changes</button>
              {currentHousehold.current_user_role === 'owner' && (
                <button type="button" className={styles.dangerBtn} onClick={handleDelete} disabled={isLoading}>
                  Delete Household
                </button>
              )}
            </div>
          </form>
        </section>
      )}

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2>Your Households</h2>
          {currentHousehold && <button onClick={() => navigate('/household/members')}>Manage Members</button>}
        </div>
        <div className={styles.list}>
          {households.map((household, index) => (
            <div
              key={household.id}
              className={`${styles.card} ${currentHousehold?.id === household.id ? styles.active : ''}`}
              style={{ borderTopColor: household.color }}
              role="button"
              tabIndex={0}
              onClick={() => selectHousehold(index)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  selectHousehold(index)
                }
              }}
            >
              <span className={styles.dot} style={{ background: household.color }} />
              <div className={styles.info}>
                <span className={styles.name}>{household.name}</span>
                <span className={styles.meta}>{household.member_count || 0} members · {household.current_user_role}</span>
              </div>
              {household.current_user_role !== 'owner' && (
                <button
                  className={styles.leaveBtn}
                  onClick={(e) => {
                    e.stopPropagation()
                    handleLeave(household.id, household.name)
                  }}
                >
                  Leave
                </button>
              )}
            </div>
          ))}
        </div>
        <button className={styles.createBtn} onClick={() => setShowCreate(true)}>+ Create Household</button>
      </section>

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
