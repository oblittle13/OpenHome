import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { authService } from '@/services/authService'
import toast from 'react-hot-toast'
import styles from './LoginPage.module.css'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const { login } = useAuth()
  const { theme, toggleTheme } = useTheme()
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
      <button className={styles.themeToggle} type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
        {theme === 'dark' ? 'Light' : 'Dark'}
      </button>
      <div className={styles.card}>
        <div className={styles.logo}>
          <div className={styles.brandMark}>OH</div>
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
