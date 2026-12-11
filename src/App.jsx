
import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import HomePage from './components/HomePage'
import './App.css'

function App() {
  const [mode, setMode] = useState('signup')
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let mounted = true

    async function loadSession() {
      const { data } = await supabase.auth.getSession()
      if (mounted) setSession(data.session)
    }

    loadSession()

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => setSession(newSession)
    )

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    async function loadProfile() {
      if (!session?.user) {
        setProfile(null)
        return
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('username, display_name, bio, avatar_url')
        .eq('id', session.user.id)
        .single()

      if (error) {
        setMessage('Could not load profile: ' + error.message)
      } else {
        setProfile(data)
      }
    }

    loadProfile()
  }, [session])

  async function handleSignup(event) {
    event.preventDefault()
    setMessage('')

    const cleanUsername = username.trim().toLowerCase()

    if (!/^[a-zA-Z0-9_]{3,30}$/.test(cleanUsername)) {
      setMessage('Username must be 3–30 characters and use only letters, numbers and underscores.')
      return
    }

    if (password.length < 8) {
      setMessage('Password must contain at least 8 characters.')
      return
    }

    if (!displayName.trim()) {
      setMessage('Please enter your display name.')
      return
    }

    setLoading(true)

    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          username: cleanUsername,
          display_name: displayName.trim()
        }
      }
    })

    setLoading(false)

    if (error) {
      setMessage(error.message)
    } else {
      setMessage('Registration submitted! Check your email for the verification link.')
    }
  }

  async function handleLogin(event) {
    event.preventDefault()
    setMessage('')
    setLoading(true)

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    })

    setLoading(false)

    if (error) setMessage(error.message)
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      setMessage(error.message)
    } else {
      setProfile(null)
      setMessage('You have signed out.')
    }
  }

  const styles = {
    page: {
      minHeight: '100vh',
      background: 'radial-gradient(circle at top, #102b50, #050914 65%)',
      color: 'white',
      fontFamily: 'Arial, sans-serif',
      padding: '24px',
      boxSizing: 'border-box'
    },
    panel: {
      width: '100%',
      maxWidth: '430px',
      margin: 'auto',
      background: 'rgba(10, 22, 42, 0.95)',
      border: '1px solid #164b70',
      borderRadius: '18px',
      padding: '32px',
      boxSizing: 'border-box'
    },
    input: {
      width: '100%',
      boxSizing: 'border-box',
      padding: '14px',
      marginTop: '8px',
      marginBottom: '18px',
      borderRadius: '8px',
      border: '1px solid #245174',
      background: '#071426',
      color: 'white',
      fontSize: '15px'
    },
    button: {
      width: '100%',
      padding: '14px',
      border: 'none',
      borderRadius: '8px',
      background: 'linear-gradient(90deg, #0077ff, #00d9ff)',
      color: '#00111f',
      fontWeight: 'bold',
      fontSize: '16px',
      cursor: 'pointer'
    }
  }

  if (session && profile) {
    return (
      <HomePage
        user={session.user}
        profile={profile}
        onLogout={handleLogout}
      />
    )
  }

  if (session && !profile) {
    return (
      <main style={{ ...styles.page, display: 'grid', placeItems: 'center' }}>
        <p>Loading your NEXORA MEDIA profile...</p>
      </main>
    )
  }

  return (
    <main style={{ ...styles.page, display: 'grid', placeItems: 'center' }}>
      <section style={styles.panel}>
        <h1 style={{ color: '#00d9ff', textAlign: 'center', letterSpacing: '3px' }}>
          NEXORA MEDIA
        </h1>

        <p style={{ textAlign: 'center', color: '#9bb8d2' }}>
          Your world. Your content. Your connection.
        </p>

        <h2 style={{ textAlign: 'center' }}>
          {mode === 'signup' ? 'Create your account' : 'Welcome back'}
        </h2>

        <form onSubmit={mode === 'signup' ? handleSignup : handleLogin}>
          {mode === 'signup' && (
            <>
              <label>Display name</label>
              <input
                style={styles.input}
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Your name"
                required
                maxLength={50}
              />

              <label>Username</label>
              <input
                style={styles.input}
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Choose a unique username"
                required
                minLength={3}
                maxLength={30}
              />
            </>
          )}

          <label>Email address</label>
          <input
            style={styles.input}
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />

          <label>Password</label>
          <input
            style={styles.input}
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            minLength={8}
            required
          />

          <button style={styles.button} disabled={loading}>
            {loading ? 'PLEASE WAIT...' : mode === 'signup' ? 'CREATE ACCOUNT' : 'LOG IN'}
          </button>
        </form>

        {message && (
          <p style={{ color: '#00d9ff', lineHeight: 1.5 }}>{message}</p>
        )}

        <p style={{ textAlign: 'center', marginTop: '24px' }}>
          {mode === 'signup' ? 'Already have an account?' : "Don't have an account?"}
        </p>

        <button
          style={{
            ...styles.button,
            background: 'transparent',
            color: '#00d9ff',
            border: '1px solid #00d9ff'
          }}
          onClick={() => {
            setMode(mode === 'signup' ? 'login' : 'signup')
            setMessage('')
          }}
        >
          {mode === 'signup' ? 'LOG IN' : 'CREATE ACCOUNT'}
        </button>
      </section>
    </main>
  )
}

export default App
