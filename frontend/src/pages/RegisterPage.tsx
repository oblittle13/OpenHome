import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import toast from 'react-hot-toast'
import styles from './LoginPage.module.css'

export function RegisterPage() {
  const [form, setForm] = useState({ username: '', email: '', password: '', password_confirm: '', first_name: '', last_name: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(false)
  const { register } = useAuth()
  const navigate = useNavigate()

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!form.username) newErrors.username = 'Username is required'
    else if (form.username.length < 3) newErrors.username = 'Username must be at least 3 characters'
    if (!form.email) newErrors.email = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(form.email)) newErrors.email = 'Invalid email format'
    if (!form.password) newErrors.password = 'Password is required'
    else if (form.password.length < 8) newErrors.password = 'Password must be at least 8 characters'
    if (form.password !== form.password_confirm) newErrors.password_confirm = 'Passwords do not match'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setIsLoading(true)
    try {
      await register(form)
      toast.success('Account created successfully!')
      navigate('/')
    } catch (err: unknown) {
      const error = err as { response?: { data?: Record<string, unknown> } }
      const data = error.response?.data
      if (data) {
        const flatErrors = Object.entries(data).map(([k, v]) => `${k}: ${Array.isArray(v) ? v[0] : v}`).join(', ')
        toast.error(flatErrors || 'Registration failed')
      } else {
        toast.error('Registration failed')
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleChange = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [field]: e.target.value }))
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: '' }))
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <svg width="48" height="48" viewBox="0 0 100 100" fill="none">
            <ellipse cx="50" cy="40" rx="28" ry="24" fill="url(#regGrad)"/>
            <circle cx="40" cy="36" r="5" fill="white"/><circle cx="60" cy="36" r="5" fill="white"/>
            <circle cx="40" cy="36" r="2.5" fill="#1E1B4B"/><circle cx="60" cy="36" r="2.5" fill="#1E1B4B"/>
            <ellipse cx="50" cy="45" rx="6" ry="4" fill="#A78BFA"/>
            <path d="M22 42 Q15 55 18 68 Q20 72 23 68 Q25 58 28 50" fill="url(#regGrad)" opacity="0.9"/>
            <path d="M78 42 Q85 55 82 68 Q80 72 77 68 Q75 58 72 50" fill="url(#regGrad)" opacity="0.9"/>
            <defs><linearGradient id="regGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#8B5CF6"/><stop offset="100%" stopColor="#6366F1"/></linearGradient></defs>
          </svg>
          <h1>Create Account</h1>
        </div>
        <p className={styles.subtitle}>Join OpenHome and organize your household</p>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.row}>
            <div className={styles.field}>
              <label>First Name</label>
              <input type="text" value={form.first_name} onChange={handleChange('first_name')} placeholder="Alice" disabled={isLoading} />
            </div>
            <div className={styles.field}>
              <label>Last Name</label>
              <input type="text" value={form.last_name} onChange={handleChange('last_name')} placeholder="Johnson" disabled={isLoading} />
            </div>
          </div>
          <div className={styles.field}>
            <label>Username</label>
            <input type="text" value={form.username} onChange={handleChange('username')} placeholder="alice_j" className={errors.username ? styles.inputError : ''} disabled={isLoading} />
            {errors.username && <span className={styles.error}>{errors.username}</span>}
          </div>
          <div className={styles.field}>
            <label>Email</label>
            <input type="email" value={form.email} onChange={handleChange('email')} placeholder="alice@example.com" className={errors.email ? styles.inputError : ''} disabled={isLoading} />
            {errors.email && <span className={styles.error}>{errors.email}</span>}
          </div>
          <div className={styles.field}>
            <label>Password</label>
            <input type="password" value={form.password} onChange={handleChange('password')} placeholder="At least 8 characters" className={errors.password ? styles.inputError : ''} disabled={isLoading} />
            {errors.password && <span className={styles.error}>{errors.password}</span>}
          </div>
          <div className={styles.field}>
            <label>Confirm Password</label>
            <input type="password" value={form.password_confirm} onChange={handleChange('password_confirm')} placeholder="Repeat password" className={errors.password_confirm ? styles.inputError : ''} disabled={isLoading} />
            {errors.password_confirm && <span className={styles.error}>{errors.password_confirm}</span>}
          </div>
          <button type="submit" className={styles.submitButton} disabled={isLoading}>
            {isLoading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className={styles.footer}>
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  )
}