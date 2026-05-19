import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import App from './App.tsx'
import { LandingPage } from './LandingPage.tsx'
import { AuthPage } from './AuthPage.tsx'
import { supabase } from './supabaseClient'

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
  const [loading, setLoading] = useState(true)

  useEffect(() => {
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
    await supabase.auth.signOut()
    window.history.replaceState({}, '', '/')
    setRoute('landing')
  }, [])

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