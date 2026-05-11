import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { authService } from '@/services/authService'
import toast from 'react-hot-toast'
import styles from './LoginPage.module.css'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const { login } = useAuth()
  const navigate = useNavigate()

  const validate = () => {
    const newErrors: typeof errors = {}
    if (!email) newErrors.email = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(email)) newErrors.email = 'Invalid email format'
    if (!password) newErrors.password = 'Password is required'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setIsLoading(true)
    try {
      await login(email, password)
      toast.success('Welcome back!')
      navigate('/')
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } }
      toast.error(error.response?.data?.detail || 'Invalid credentials')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDemoLogin = async (userEmail: string) => {
    setIsLoading(true)
    try {
      await authService.login(userEmail, 'password123')
      await login(userEmail, 'password123')
      toast.success(`Logged in as ${userEmail}`)
      navigate('/')
    } catch {
      toast.error('Demo login failed. Please seed the database first.')
      setIsLoading(false)
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.logo}>
          <svg width="48" height="48" viewBox="0 0 100 100" fill="none">
            <ellipse cx="50" cy="40" rx="28" ry="24" fill="url(#loginGrad)"/>
            <circle cx="40" cy="36" r="5" fill="white"/>
            <circle cx="60" cy="36" r="5" fill="white"/>
            <circle cx="40" cy="36" r="2.5" fill="#1E1B4B"/>
            <circle cx="60" cy="36" r="2.5" fill="#1E1B4B"/>
            <ellipse cx="50" cy="45" rx="6" ry="4" fill="#A78BFA"/>
            <path d="M22 42 Q15 55 18 68 Q20 72 23 68 Q25 58 28 50" fill="url(#loginGrad)" opacity="0.9"/>
            <path d="M32 48 Q20 58 22 72 Q24 76 27 72 Q28 62 36 54" fill="url(#loginGrad)" opacity="0.9"/>
            <path d="M68 54 Q80 64 78 72 Q76 76 73 72 Q72 62 64 48" fill="url(#loginGrad)" opacity="0.9"/>
            <path d="M78 42 Q85 55 82 68 Q80 72 77 68 Q75 58 72 50" fill="url(#loginGrad)" opacity="0.9"/>
            <defs><linearGradient id="loginGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#8B5CF6"/><stop offset="100%" stopColor="#6366F1"/></linearGradient></defs>
          </svg>
          <h1>OpenHome</h1>
        </div>
        <p className={styles.subtitle}>Sign in to your household operations hub</p>

        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.field}>
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={errors.email ? styles.inputError : ''}
              disabled={isLoading}
            />
            {errors.email && <span className={styles.error}>{errors.email}</span>}
          </div>

          <div className={styles.field}>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={errors.password ? styles.inputError : ''}
              disabled={isLoading}
            />
            {errors.password && <span className={styles.error}>{errors.password}</span>}
          </div>

          <button type="submit" className={styles.submitButton} disabled={isLoading}>
            {isLoading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className={styles.divider}>
          <span>or use demo account</span>
        </div>

        <div className={styles.demoButtons}>
          <button className={styles.demoButton} onClick={() => handleDemoLogin('alice@example.com')} disabled={isLoading}>
            Alice (Owner)
          </button>
          <button className={styles.demoButton} onClick={() => handleDemoLogin('bob@example.com')} disabled={isLoading}>
            Bob (Admin)
          </button>
        </div>

        <p className={styles.footer}>
          Don't have an account? <Link to="/register">Create one</Link>
        </p>
      </div>
    </div>
  )
}