import { useState, useEffect } from 'react'
import { useHousehold } from '@/contexts/HouseholdContext'
import { useAuth } from '@/contexts/AuthContext'
import { householdService } from '@/services/householdService'
import toast from 'react-hot-toast'
import styles from './HouseholdMembersPage.module.css'

export function HouseholdMembersPage() {
  const { currentHousehold, members, fetchMembers } = useHousehold()
  const { user } = useAuth()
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
      await householdService.invite(currentHousehold.id, { email: inviteEmail, role: inviteRole })
      toast.success('Invitation created')
      setShowInvite(false)
      setInviteEmail('')
    } catch { toast.error('Failed to send invite') } finally { setIsLoading(false) }
  }

  const handleRoleChange = async (userId: number, role: string) => {
    if (!currentHousehold) return
    try {
      await householdService.updateMemberRole(currentHousehold.id, userId, role)
      await fetchMembers(currentHousehold.id)
      toast.success('Member role updated')
    } catch {
      toast.error('Failed to update role')
    }
  }

  const handleRemove = async (userId: number, name: string) => {
    if (!currentHousehold || !confirm(`Remove ${name} from this household?`)) return
    try {
      await householdService.removeMember(currentHousehold.id, userId)
      await fetchMembers(currentHousehold.id)
      toast.success('Member removed')
    } catch {
      toast.error('Failed to remove member')
    }
  }

  if (!currentHousehold) return <div className={styles.empty}>No household selected</div>

  const currentUserRole = currentHousehold.current_user_role
  const canManage = currentUserRole === 'owner' || currentUserRole === 'admin'

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Household Members</h1>
        {canManage ? (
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
            {canManage && m.role !== 'owner' && m.user_id !== user?.id ? (
              <div className={styles.memberActions}>
                <select value={m.role} onChange={e => handleRoleChange(m.user_id, e.target.value)} aria-label={`Role for ${m.full_name || m.username}`}>
                  <option value="viewer">Viewer</option>
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
                <button type="button" onClick={() => handleRemove(m.user_id, m.full_name || m.username)}>Remove</button>
              </div>
            ) : (
              <span className={`${styles.role} ${styles[m.role]}`}>{m.role}</span>
            )}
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
