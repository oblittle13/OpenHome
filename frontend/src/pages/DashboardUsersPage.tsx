import { useState, useEffect } from 'react'
import api from '@/services/api'

interface DashboardUser {
  id: number
  username: string
  email: string
  is_active: boolean
  is_staff: boolean
  created_at: string
  last_login: string | null
}

export function DashboardUsersPage() {
  const [users, setUsers] = useState<DashboardUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<DashboardUser | null>(null)
  const [form, setForm] = useState({ username: '', email: '', password: '', is_active: true, is_staff: false })
  const [saving, setSaving] = useState(false)

  const fetchUsers = async () => {
    try {
      const res = await api.get('/dashboard-users/')
      setUsers(res.data)
      setError(null)
    } catch {
      setError('Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchUsers() }, [])

  const openCreate = () => {
    setEditing(null)
    setForm({ username: '', email: '', password: '', is_active: true, is_staff: false })
    setShowModal(true)
  }

  const openEdit = (user: DashboardUser) => {
    setEditing(user)
    setForm({ username: user.username, email: user.email, password: '', is_active: user.is_active, is_staff: user.is_staff })
    setShowModal(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editing) {
        await api.patch(`/dashboard-users/${editing.id}/`, form)
      } else {
        if (!form.password) { setError('Password is required'); setSaving(false); return }
        await api.post('/dashboard-users/', form)
      }
      setShowModal(false)
      fetchUsers()
    } catch {
      setError('Save failed')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this dashboard user?')) return
    try {
      await api.delete(`/dashboard-users/${id}/`)
      fetchUsers()
    } catch {
      setError('Delete failed')
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h1>Dashboard Users</h1>
        <button className="btn btn-primary" onClick={openCreate}>+ Add User</button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {loading ? (
        <p>Loading...</p>
      ) : (
        <table className="table" style={{ width: '100%', borderCollapse: 'collapse', background: 'var(--color-surface)', borderRadius: 8 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--color-border)' }}>
              <th style={{ padding: '10px 12px', textAlign: 'left' }}>Username</th>
              <th style={{ padding: '10px 12px', textAlign: 'left' }}>Email</th>
              <th style={{ padding: '10px 12px', textAlign: 'center' }}>Staff</th>
              <th style={{ padding: '10px 12px', textAlign: 'center' }}>Active</th>
              <th style={{ padding: '10px 12px', textAlign: 'left' }}>Created</th>
              <th style={{ padding: '10px 12px', textAlign: 'left' }}>Last Login</th>
              <th style={{ padding: '10px 12px', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                <td style={{ padding: '10px 12px' }}>{u.username}</td>
                <td style={{ padding: '10px 12px' }}>{u.email || '—'}</td>
                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                  {u.is_staff ? <span style={{ color: 'var(--color-success)' }}>Yes</span> : 'No'}
                </td>
                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                  {u.is_active ? <span style={{ color: 'var(--color-success)' }}>Active</span> : <span style={{ color: 'var(--color-error)' }}>Inactive</span>}
                </td>
                <td style={{ padding: '10px 12px' }}>{new Date(u.created_at).toLocaleDateString()}</td>
                <td style={{ padding: '10px 12px' }}>{u.last_login ? new Date(u.last_login).toLocaleDateString() : 'Never'}</td>
                <td style={{ padding: '10px 12px', textAlign: 'right' }}>
                  <button className="btn btn-sm" style={{ marginRight: 8 }} onClick={() => openEdit(u)}>Edit</button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDelete(u.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {showModal && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000
        }}>
          <div style={{ background: 'var(--color-surface)', padding: 24, borderRadius: 12, width: 400, maxWidth: '90vw' }}>
            <h3 style={{ marginBottom: 16 }}>{editing ? 'Edit User' : 'Create User'}</h3>
            <form onSubmit={handleSave}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', marginBottom: 4 }}>Username</label>
                <input
                  className="form-input"
                  value={form.username}
                  onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
                  required
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--color-border)' }}
                />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', marginBottom: 4 }}>Email</label>
                <input
                  className="form-input"
                  type="email"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--color-border)' }}
                />
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', marginBottom: 4 }}>{editing ? 'New Password (leave blank to keep)' : 'Password'}</label>
                <input
                  className="form-input"
                  type="password"
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  required={!editing}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid var(--color-border)' }}
                />
              </div>
              <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.is_active} onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))} />
                  Active
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.is_staff} onChange={e => setForm(f => ({ ...f, is_staff: e.target.checked }))} />
                  Staff
                </label>
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}