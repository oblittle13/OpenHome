import { useState, useEffect } from 'react'
import { useHousehold } from '@/contexts/HouseholdContext'
import toast from 'react-hot-toast'
import styles from './HouseholdMembersPage.module.css'

export function HouseholdMembersPage() {
  const { currentHousehold, members, fetchMembers } = useHousehold()
  const [isLoading, setIsLoading] = useState(false)
  const [showInvite, setShowInvite] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('member')

  useEffect(() => {
    if (currentHousehold) fetchMembers(currentHousehold.id)
  }, [currentHousehold, fetchMembers])

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentHousehold || !inviteEmail) return
    setIsLoading(true)
    try {
      const { householdService } = await import('@/services/householdService')
      const data = await householdService.invite(currentHousehold.id, { email: inviteEmail, role: inviteRole })
      toast.success(`Invite sent! Token: ${data.token.slice(0, 20)}...`)
      setShowInvite(false)
      setInviteEmail('')
    } catch { toast.error('Failed to send invite') } finally { setIsLoading(false) }
  }

  if (!currentHousehold) return <div className={styles.empty}>No household selected</div>

  const currentUserRole = currentHousehold.current_user_role

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Household Members</h1>
        {currentUserRole === 'owner' || currentUserRole === 'admin' ? (
          <button className={styles.inviteBtn} onClick={() => setShowInvite(true)}>Invite Member</button>
        ) : null}
      </div>
      <div className={styles.list}>
        {members.map(m => (
          <div key={m.id} className={styles.memberCard}>
            <span className={styles.avatar}>{m.full_name?.[0] || m.username[0]}</span>
            <div className={styles.info}>
              <span className={styles.name}>{m.full_name || m.username}</span>
              <span className={styles.email}>{m.email}</span>
            </div>
            <span className={`${styles.role} ${styles[m.role]}`}>{m.role}</span>
          </div>
        ))}
      </div>
      {showInvite && (
        <div className={styles.modal}>
          <div className={styles.modalContent}>
            <h2>Invite Member</h2>
            <form onSubmit={handleInvite}>
              <div className={styles.field}><label>Email *</label><input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)} required /></div>
              <div className={styles.field}><label>Role</label><select value={inviteRole} onChange={e => setInviteRole(e.target.value)}><option value="viewer">Viewer</option><option value="member">Member</option><option value="admin">Admin</option></select></div>
              <div className={styles.actions}>
                <button type="button" className={styles.cancelBtn} onClick={() => setShowInvite(false)}>Cancel</button>
                <button type="submit" className={styles.saveBtn} disabled={isLoading}>{isLoading ? 'Sending...' : 'Send Invite'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}