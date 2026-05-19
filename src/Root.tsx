import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import App from './App.tsx'
import { LandingPage } from './LandingPage.tsx'
import { AuthPage } from './AuthPage.tsx'
import {
  isSupabaseConfigured,
  supabase,
  supabaseConfigError,
} from './supabaseClient'

type Route = 'landing' | 'auth' | 'app'

function isStandaloneApp() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in window.navigator &&
      (window.navigator as Navigator & { standalone?: boolean }).standalone)
  )
}

function getRoute(): Route {
  const path = window.location.pathname
  if (path === '/app' || path.startsWith('/app/')) return 'app'
  if (path === '/auth' || path.startsWith('/auth/')) return 'auth'
  return 'landing'
}

export default function Root() {
  const [route, setRoute] = useState<Route>(getRoute)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return
    }

    // Check current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
      
      // If user is logged in and on landing/auth page, redirect to app
      if (session?.user && (getRoute() === 'landing' || getRoute() === 'auth')) {
        window.history.replaceState({}, '', '/app')
        setRoute('app')
      }
    })

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setUser(session?.user ?? null)
        
        if (event === 'SIGNED_IN' && session?.user) {
          window.history.replaceState({}, '', '/app')
          setRoute('app')
        } else if (event === 'SIGNED_OUT') {
          window.history.replaceState({}, '', '/')
          setRoute('landing')
        }
      }
    )

    // If running as standalone PWA on landing, redirect to app
    if (isStandaloneApp() && getRoute() === 'landing') {
      window.history.replaceState({}, '', '/app')
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRoute('app')
    }

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return
    }

    function onPopState() {
      const newRoute = getRoute()
      setRoute(newRoute)
      
      // If trying to access app without auth, redirect to auth
      if (newRoute === 'app' && !user && !loading) {
        window.history.replaceState({}, '', '/auth')
        setRoute('auth')
      }
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [user, loading])

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path)
    setRoute(getRoute())
    window.scrollTo(0, 0)
  }, [])

  const handleAuthenticated = useCallback(() => {
    window.history.pushState({}, '', '/app')
    setRoute('app')
  }, [])

  const handleLogout = useCallback(async () => {
    if (!isSupabaseConfigured) {
      return
    }

    await supabase.auth.signOut()
    window.history.replaceState({}, '', '/')
    setRoute('landing')
  }, [])

  if (!isSupabaseConfigured) {
    return (
      <div style={{
        alignItems: 'center',
        background: '#0b0f17',
        color: '#94a3b8',
        display: 'flex',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        justifyContent: 'center',
        minHeight: '100vh',
        padding: '24px',
      }}>
        <div style={{
          background: '#111827',
          border: '1px solid #243044',
          borderRadius: '8px',
          maxWidth: '560px',
          padding: '24px',
          width: '100%',
        }}>
          <p style={{
            color: '#60a5fa',
            fontSize: '12px',
            fontWeight: 800,
            letterSpacing: 0,
            margin: '0 0 10px',
            textTransform: 'uppercase',
          }}>
            PocketPOS setup required
          </p>
          <h1 style={{
            color: '#f8fafc',
            fontSize: '28px',
            lineHeight: 1.1,
            margin: '0 0 12px',
          }}>
            Supabase environment variables are missing
          </h1>
          <p style={{ lineHeight: 1.6, margin: '0 0 16px' }}>
            {supabaseConfigError}
          </p>
          <div style={{
            background: '#0f172a',
            border: '1px solid #243044',
            borderRadius: '7px',
            color: '#e2e8f0',
            display: 'grid',
            fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace',
            fontSize: '13px',
            gap: '8px',
            padding: '14px',
          }}>
            <span>VITE_SUPABASE_URL</span>
            <span>VITE_SUPABASE_ANON_KEY</span>
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '40px',
            height: '40px',
            border: '3px solid #e5e7eb',
            borderTopColor: '#667eea',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
            margin: '0 auto 16px'
          }} />
          <p style={{ color: '#6b7280', fontSize: '14px' }}>Loading...</p>
        </div>
      </div>
    )
  }

  if (route === 'auth') {
    return (
      <AuthPage 
        onAuthenticated={handleAuthenticated} 
        onBackToLanding={() => {
          window.history.pushState({}, '', '/')
          setRoute('landing')
        }} 
      />
    )
  }

  if (route === 'app') {
    if (!user) {
      // Redirect to auth if not logged in
      window.history.replaceState({}, '', '/auth')
      setRoute('auth')
      return null
    }
    return <App onHome={() => navigate('/')} user={user} onLogout={handleLogout} />
  }

  // Landing page
  return (
    <LandingPage 
      onOpenApp={() => {
        if (user) {
          navigate('/app')
        } else {
          navigate('/auth')
        }
      }} 
    />
  )
}
