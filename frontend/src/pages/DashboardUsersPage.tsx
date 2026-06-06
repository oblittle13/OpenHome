import { useEffect, useState } from 'react'
import api from '@/services/api'
import toast from 'react-hot-toast'
import styles from './DashboardUsersPage.module.css'

interface DashboardUser {
  id: number
  username: string
  email: string
  is_active: boolean
  is_staff: boolean
  created_at: string
  last_login: string | null
}

const emptyForm = { username: '', email: '', password: '', is_active: true, is_staff: false }

export function DashboardUsersPage() {
  const [users, setUsers] = useState<DashboardUser[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<DashboardUser | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  const fetchUsers = async () => {
    setLoading(true)
    try {
      const response = await api.get<DashboardUser[]>('/dashboard-users/')
      setUsers(response.data)
    } catch {
      toast.error('Failed to load dashboard users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [])

  const openCreate = () => {
    setEditing(null)
    setForm(emptyForm)
    setShowModal(true)
  }

  const openEdit = (user: DashboardUser) => {
    setEditing(user)
    setForm({
      username: user.username,
      email: user.email,
      password: '',
      is_active: user.is_active,
      is_staff: user.is_staff,
    })
    setShowModal(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editing) {
        await api.patch(`/dashboard-users/${editing.id}/`, form)
      } else {
        await api.post('/dashboard-users/', form)
      }
      setShowModal(false)
      toast.success(editing ? 'Dashboard user updated' : 'Dashboard user created')
      await fetchUsers()
    } catch {
      toast.error('Failed to save dashboard user')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (user: DashboardUser) => {
    if (!confirm(`Delete ${user.username}?`)) return
    try {
      await api.delete(`/dashboard-users/${user.id}/`)
      setUsers(current => current.filter(item => item.id !== user.id))
      toast.success('Dashboard user deleted')
    } catch {
      toast.error('Failed to delete dashboard user')
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Dashboard Users</h1>
          <p>Manage access to the system monitoring dashboard.</p>
        </div>
        <button className={styles.primaryBtn} onClick={openCreate}>Add User</button>
      </div>

      {loading ? (
        <div className={styles.state}>Loading users...</div>
      ) : users.length === 0 ? (
        <div className={styles.state}>No dashboard users have been created.</div>
      ) : (
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Username</th>
                <th>Email</th>
                <th>Staff</th>
                <th>Status</th>
                <th>Created</th>
                <th>Last Login</th>
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id}>
                  <td data-label="Username"><strong>{user.username}</strong></td>
                  <td data-label="Email">{user.email || 'Not set'}</td>
                  <td data-label="Staff">{user.is_staff ? 'Yes' : 'No'}</td>
                  <td data-label="Status">
                    <span className={user.is_active ? styles.active : styles.inactive}>
                      {user.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td data-label="Created">{new Date(user.created_at).toLocaleDateString()}</td>
                  <td data-label="Last Login">{user.last_login ? new Date(user.last_login).toLocaleDateString() : 'Never'}</td>
                  <td className={styles.rowActions}>
                    <button onClick={() => openEdit(user)}>Edit</button>
                    <button className={styles.deleteBtn} onClick={() => handleDelete(user)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="dashboard-user-modal-title">
          <div className={styles.modalContent}>
            <h2 id="dashboard-user-modal-title">{editing ? 'Edit Dashboard User' : 'Create Dashboard User'}</h2>
            <form onSubmit={handleSave}>
              <label>
                Username
                <input value={form.username} onChange={e => setForm(current => ({ ...current, username: e.target.value }))} required />
              </label>
              <label>
                Email
                <input type="email" value={form.email} onChange={e => setForm(current => ({ ...current, email: e.target.value }))} />
              </label>
              <label>
                {editing ? 'New Password' : 'Password'}
                <input type="password" value={form.password} onChange={e => setForm(current => ({ ...current, password: e.target.value }))} required={!editing} />
                {editing && <span>Leave blank to keep the current password.</span>}
              </label>
              <div className={styles.checks}>
                <label><input type="checkbox" checked={form.is_active} onChange={e => setForm(current => ({ ...current, is_active: e.target.checked }))} /> Active</label>
                <label><input type="checkbox" checked={form.is_staff} onChange={e => setForm(current => ({ ...current, is_staff: e.target.checked }))} /> Staff</label>
              </div>
              <div className={styles.modalActions}>
                <button type="button" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className={styles.primaryBtn} disabled={saving}>{saving ? 'Saving...' : 'Save User'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
