import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { authService } from '@/services/authService'
import toast from 'react-hot-toast'
import styles from './ProfilePage.module.css'

export function ProfilePage() {
  const { user, updateProfile, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    bio: user?.bio || '',
    timezone: user?.timezone || 'UTC',
    phone: user?.phone || '',
  })
  const [isLoading, setIsLoading] = useState(false)
  const [passwordLoading, setPasswordLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    try {
      await authService.updateProfile(form)
      await refreshUser()
      toast.success('Profile updated!')
    } catch { toast.error('Failed to update profile') } finally { setIsLoading(false) }
  }

  return (
    <div className={styles.page}>
      <h1>Profile</h1>
      <form onSubmit={handleSubmit} className={styles.form}>
        <div className={styles.avatar}>
          <span className={styles.avatarLarge}>{user?.first_name?.[0] || user?.username?.[0] || 'U'}</span>
        </div>
        <div className={styles.row}>
          <div className={styles.field}><label>First Name</label><input type="text" value={form.first_name} onChange={e => setForm(p => ({ ...p, first_name: e.target.value }))} /></div>
          <div className={styles.field}><label>Last Name</label><input type="text" value={form.last_name} onChange={e => setForm(p => ({ ...p, last_name: e.target.value }))} /></div>
        </div>
        <div className={styles.field}><label>Email</label><input type="email" value={user?.email || ''} disabled className={styles.disabled} /><span className={styles.hint}>Email cannot be changed</span></div>
        <div className={styles.field}><label>Bio</label><textarea value={form.bio} onChange={e => setForm(p => ({ ...p, bio: e.target.value }))} rows={3} /></div>
        <div className={styles.row}>
          <div className={styles.field}><label>Timezone</label><input type="text" value={form.timezone} onChange={e => setForm(p => ({ ...p, timezone: e.target.value }))} /></div>
          <div className={styles.field}><label>Phone</label><input type="tel" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} /></div>
        </div>
        <button type="submit" className={styles.saveBtn} disabled={isLoading}>{isLoading ? 'Saving...' : 'Save Changes'}</button>
      </form>
    </div>
  )
}