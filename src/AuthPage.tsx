import { useCallback, useState } from 'react'
import { Eye, EyeOff, LogIn, UserPlus, Mail, Lock, Store, ArrowLeft } from 'lucide-react'
import { supabase } from './supabaseClient'
import './AuthPage.css'

type AuthMode = 'login' | 'register'

type AuthPageProps = {
  onAuthenticated: () => void
  onBackToLanding: () => void
}

export function AuthPage({ onAuthenticated, onBackToLanding }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const handleLogin = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    if (!email || !password) {
      setError('Please fill in all fields.')
      setLoading(false)
      return
    }

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) {
        setError(authError.message)
        setLoading(false)
        return
      }

      if (data.user) {
        setMessage('Login successful! Redirecting...')
        setTimeout(() => onAuthenticated(), 500)
      }
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [email, password, onAuthenticated])

  const handleRegister = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)

    if (!email || !password || !fullName) {
      setError('Please fill in all required fields.')
      setLoading(false)
      return
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.')
      setLoading(false)
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      setLoading(false)
      return
    }

    try {
      const { data, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            business_name: businessName,
          },
        },
      })

      if (authError) {
        setError(authError.message)
        setLoading(false)
        return
      }

      if (data.user) {
        setMessage('Account created successfully! Please check your email to confirm your account.')
        setTimeout(() => onAuthenticated(), 1500)
      }
    } catch {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [email, password, confirmPassword, fullName, businessName, onAuthenticated])

  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault()
    if (mode === 'login') {
      handleLogin(e)
    } else {
      handleRegister(e)
    }
  }, [mode, handleLogin, handleRegister])

  const toggleMode = useCallback(() => {
    setMode(mode === 'login' ? 'register' : 'login')
    setError('')
    setMessage('')
    setPassword('')
    setConfirmPassword('')
  }, [mode])

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <button 
              className="auth-back-button" 
              type="button" 
              onClick={onBackToLanding}
              aria-label="Go back to home"
            >
              <ArrowLeft size={18} />
            </button>
            <div className="auth-logo">
              <Store size={28} />
              <span>PocketPOS</span>
            </div>
            <h1>{mode === 'login' ? 'Welcome back' : 'Create account'}</h1>
            <p className="auth-subtitle">
              {mode === 'login' 
                ? 'Sign in to access your point of sale system' 
                : 'Get started with your own POS system'}
            </p>
          </div>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          {message && (
            <div className="auth-message" role="status">
              {message}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="auth-field">
              <label htmlFor="email">
                <Mail size={16} />
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                disabled={loading}
              />
            </div>

            {mode === 'register' && (
              <>
                <div className="auth-field">
                  <label htmlFor="fullName">
                    <UserPlus size={16} />
                    Full Name <span className="required">*</span>
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="John Doe"
                    disabled={loading}
                  />
                </div>

                <div className="auth-field">
                  <label htmlFor="businessName">
                    <Store size={16} />
                    Business Name <span className="optional">(optional)</span>
                  </label>
                  <input
                    id="businessName"
                    type="text"
                    autoComplete="organization"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="My Store"
                    disabled={loading}
                  />
                </div>
              </>
            )}

            <div className="auth-field">
              <label htmlFor="password">
                <Lock size={16} />
                Password
              </label>
              <div className="auth-password-input">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={loading}
                />
                <button
                  type="button"
                  className="auth-toggle-password"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  disabled={loading}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="auth-field">
                <label htmlFor="confirmPassword">
                  <Lock size={16} />
                  Confirm Password
                </label>
                <div className="auth-password-input">
                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    className="auth-toggle-password"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    disabled={loading}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            <button 
              type="submit" 
              className="auth-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <span className="auth-loading">
                  <span className="auth-spinner" />
                  Please wait...
                </span>
              ) : mode === 'login' ? (
                <>
                  <LogIn size={18} />
                  Sign In
                </>
              ) : (
                <>
                  <UserPlus size={18} />
                  Create Account
                </>
              )}
            </button>
          </form>

          <div className="auth-footer">
            {mode === 'login' ? (
              <p>
                Don't have an account?{' '}
                <button 
                  type="button" 
                  className="auth-link" 
                  onClick={toggleMode}
                  disabled={loading}
                >
                  Sign up
                </button>
              </p>
            ) : (
              <p>
                Already have an account?{' '}
                <button 
                  type="button" 
                  className="auth-link" 
                  onClick={toggleMode}
                  disabled={loading}
                >
                  Sign in
                </button>
              </p>
            )}
          </div>

          <div className="auth-features">
            <div className="auth-feature">
              <strong>Separate POS</strong>
              <span>Each account has its own products and transactions</span>
            </div>
            <div className="auth-feature">
              <strong>Secure</strong>
              <span>Your data is protected with Row Level Security</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}