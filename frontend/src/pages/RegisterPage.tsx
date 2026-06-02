import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import toast from 'react-hot-toast'
import styles from './LoginPage.module.css'

export function RegisterPage() {
  const [form, setForm] = useState({ username: '', email: '', password: '', password_confirm: '', first_name: '', last_name: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isLoading, setIsLoading] = useState(false)
  const { register } = useAuth()
  const { theme, toggleTheme } = useTheme()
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
      <button className={styles.themeToggle} type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
        {theme === 'dark' ? 'Light' : 'Dark'}
      </button>
      <div className={styles.card}>
        <div className={styles.logo}>
          <div className={styles.brandMark}>OH</div>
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
