import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  LockKeyhole,
  Mail,
  Wallet,
  LoaderCircle,
  ArrowLeft,
} from 'lucide-react'

import { supabase } from './lib/supabase'
import FinanceApp from './FinanceApp'
import CommandCenter from './CommandCenter'
import { useModuleEntitlements } from './ModuleAccess'

type AuthMode = 'login' | 'register' | 'reset'

function FinanceAccessRoute({ user, onBack }: { user: Session['user']; onBack: () => void }) {
  const { accessLoading, hasAccess } = useModuleEntitlements(user)
  useEffect(() => {
    if (!accessLoading && !hasAccess('finance')) onBack()
  }, [accessLoading, hasAccess, onBack])
  if (accessLoading) return <div className="auth-loading"><LoaderCircle className="auth-spinner" size={30} /><span>Memeriksa akses Finance...</span></div>
  if (!hasAccess('finance')) return null
  return <FinanceApp user={user} />
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const [showFinance, setShowFinance] = useState(false)

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return

      if (error) setError(error.message)

      setSession(data.session)
      setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setShowFinance(false)
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setBusy(true)
    setError('')
    setMessage('')

    try {
      const cleanEmail = email.trim()

      if (mode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })

        if (error) throw error

        if (!data.session) {
          setMessage(
            'Pendaftaran berhasil. Silakan periksa email untuk verifikasi akun.'
          )
        } else {
          setMessage('Akun berhasil dibuat.')
        }
      } else if (mode === 'reset') {
        const { error } =
          await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: window.location.origin,
          })

        if (error) throw error

        setMessage(
          'Jika email terdaftar, tautan reset password akan dikirim.'
        )
      } else {
        const { error } =
          await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          })

        if (error) throw error
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan. Silakan coba lagi.'
      )
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="auth-loading">
        <LoaderCircle className="auth-spinner" size={30} />
        <span>Memeriksa akun...</span>
      </div>
    )
  }

  if (session) {
    if (showFinance) {
      return (
        <div>
          <div
            style={{
              paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)',
              paddingBottom: '12px',
              paddingLeft: '18px',
              paddingRight: '18px',
              background: '#ffffff',
              borderBottom: '1px solid #e9edf2',
              position: 'sticky',
              top: 0,
              zIndex: 100,
            }}
          >
            <button
              onClick={() => setShowFinance(false)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                border: '1px solid #e5e7eb',
                background: '#ffffff',
                borderRadius: 12,
                padding: '10px 14px',
                fontWeight: 600,
                color: '#202634',
              }}
            >
              <ArrowLeft size={17} />
              Kembali ke Command Center
            </button>
          </div>

          <FinanceAccessRoute user={session.user} onBack={() => setShowFinance(false)} />
        </div>
      )
    }

    return (
      <CommandCenter
        user={session.user}
        onOpenFinance={() => setShowFinance(true)}
      />
    )
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo">D</div>
          <div>
            <strong>DT COMMAND</strong>
            <span>CENTER</span>
          </div>
        </div>

        <div className="auth-heading">
          <div className="auth-icon">
            <Wallet size={23} />
          </div>

          <span className="auth-eyebrow">
            PERSONAL & BUSINESS WORKSPACE
          </span>

          <h1>
            {mode === 'login'
              ? 'Selamat datang kembali'
              : mode === 'register'
                ? 'Buat akun baru'
                : 'Reset password'}
          </h1>

          <p>
            {mode === 'login'
              ? 'Satu pusat kendali untuk keuangan, CRM properti, dan operasional website.'
              : mode === 'register'
                ? 'Buat akun untuk mulai menggunakan DT COMMAND CENTER.'
                : 'Masukkan email untuk menerima tautan reset password.'}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Email
            <div className="auth-input">
              <Mail size={17} />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="nama@email.com"
                autoComplete="email"
                required
              />
            </div>
          </label>

          {mode !== 'reset' && (
            <label>
              Password
              <div className="auth-input">
                <LockKeyhole size={17} />
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  minLength={6}
                  autoComplete={
                    mode === 'login'
                      ? 'current-password'
                      : 'new-password'
                  }
                  required
                />
              </div>
            </label>
          )}

          {error && (
            <div className="auth-message auth-error">
              {error}
            </div>
          )}

          {message && (
            <div className="auth-message auth-success">
              {message}
            </div>
          )}

          <button
            className="auth-submit"
            type="submit"
            disabled={busy}
          >
            {busy
              ? 'Memproses...'
              : mode === 'login'
                ? 'Login'
                : mode === 'register'
                  ? 'Buat akun'
                  : 'Kirim tautan reset'}
          </button>
        </form>

        <div className="auth-links">
          {mode === 'login' ? (
            <>
              <button
                onClick={() => {
                  setMode('reset')
                  setError('')
                  setMessage('')
                }}
              >
                Lupa password?
              </button>

              <span>
                Belum punya akun?{' '}
                <button
                  onClick={() => {
                    setMode('register')
                    setError('')
                    setMessage('')
                  }}
                >
                  Daftar
                </button>
              </span>
            </>
          ) : (
            <button
              onClick={() => {
                setMode('login')
                setError('')
                setMessage('')
              }}
            >
              Kembali ke login
            </button>
          )}
        </div>

        <div className="auth-footer">
          Secure account authentication
        </div>
      </section>
    </main>
  )
}
