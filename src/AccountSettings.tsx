import { useEffect, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  Save,
  Settings,
  UserRound,
  X,
} from 'lucide-react'
import { supabase } from './lib/supabase'

type Props = {
  user: User
  onClose: () => void
}

export default function AccountSettings({ user, onClose }: Props) {
  const metadata = user.user_metadata || {}

  const [fullName, setFullName] = useState(
    typeof metadata.full_name === 'string' ? metadata.full_name : ''
  )

  const [username, setUsername] = useState(
    typeof metadata.username === 'string'
      ? metadata.username
      : user.email?.split('@')[0] || ''
  )

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  const [profileMessage, setProfileMessage] = useState('')
  const [passwordMessage, setPasswordMessage] = useState('')
  const [profileError, setProfileError] = useState('')
  const [passwordError, setPasswordError] = useState('')

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [onClose])

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setProfileError('')
    setProfileMessage('')

    const cleanName = fullName.trim()
    const cleanUsername = username.trim().replace(/^@+/, '')

    if (!cleanName) {
      setProfileError('Nama lengkap wajib diisi.')
      return
    }

    if (!cleanUsername) {
      setProfileError('Username wajib diisi.')
      return
    }

    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(cleanUsername)) {
      setProfileError(
        'Username 3–30 karakter. Gunakan huruf, angka, titik, garis bawah, atau strip.'
      )
      return
    }

    setSavingProfile(true)

    try {
      const { error } = await supabase.auth.updateUser({
        data: {
          full_name: cleanName,
          username: cleanUsername,
        },
      })

      if (error) throw error

      setFullName(cleanName)
      setUsername(cleanUsername)
      setProfileMessage('Profil berhasil diperbarui.')
    } catch (error) {
      setProfileError(
        error instanceof Error
          ? error.message
          : 'Profil gagal diperbarui.'
      )
    } finally {
      setSavingProfile(false)
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setPasswordError('')
    setPasswordMessage('')

    if (password.length < 8) {
      setPasswordError('Password baru minimal 8 karakter.')
      return
    }

    if (password !== confirmPassword) {
      setPasswordError('Konfirmasi password tidak sama.')
      return
    }

    setSavingPassword(true)

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      })

      if (error) throw error

      setPassword('')
      setConfirmPassword('')
      setPasswordMessage('Password berhasil diperbarui.')
    } catch (error) {
      setPasswordError(
        error instanceof Error
          ? error.message
          : 'Password gagal diperbarui.'
      )
    } finally {
      setSavingPassword(false)
    }
  }

  async function logout() {
    if (loggingOut) return

    if (!window.confirm('Keluar dari akun DT COMMAND CENTER?')) {
      return
    }

    setLoggingOut(true)

    const { error } = await supabase.auth.signOut()

    if (error) {
      window.alert(error.message)
      setLoggingOut(false)
    }
  }

  const initial = (
    fullName.trim() || username || user.email || 'D'
  ).charAt(0).toUpperCase()

  return (
    <div
      className="cc-account-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="cc-account-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cc-account-title"
      >
        <header className="cc-account-heading">
          <div>
            <span className="cc-eyebrow">ACCOUNT CENTER</span>
            <h2 id="cc-account-title">
              Profil & pengaturan akun
            </h2>
            <p>
              Kelola identitas dan keamanan akun DT Command Center.
            </p>
          </div>

          <button
            type="button"
            className="cc-icon-button"
            onClick={onClose}
            aria-label="Tutup pengaturan akun"
          >
            <X size={19} />
          </button>
        </header>

        <div className="cc-account-identity">
          <div className="cc-account-avatar">{initial}</div>

          <div className="cc-account-identity-copy">
            <strong>{fullName || 'Nama belum diatur'}</strong>
            <span>@{username || 'username'}</span>
            <small>{user.email || 'Email tidak tersedia'}</small>
          </div>

          <span className="cc-account-active">
            <CheckCircle2 size={13} />
            Aktif
          </span>
        </div>

        <form className="cc-account-section" onSubmit={saveProfile}>
          <div className="cc-account-section-title">
            <UserRound size={18} />
            <div>
              <strong>Informasi profil</strong>
              <span>
                Nama lengkap dan username yang ditampilkan di workspace.
              </span>
            </div>
          </div>

          <label>
            Nama lengkap
            <input
              value={fullName}
              onChange={event => setFullName(event.target.value)}
              placeholder="Contoh: Dhito Pratama"
              autoComplete="name"
              maxLength={80}
              required
            />
          </label>

          <label>
            Username
            <div className="cc-account-username-input">
              <span>@</span>
              <input
                value={username}
                onChange={event => setUsername(event.target.value)}
                placeholder="dhitoid"
                autoComplete="username"
                maxLength={30}
                required
              />
            </div>
          </label>

          <label>
            Email akun
            <div className="cc-account-readonly">
              <Mail size={16} />
              <span>{user.email || 'Email tidak tersedia'}</span>
              <small>Tidak diubah di sini</small>
            </div>
          </label>

          {profileError && (
            <p className="cc-account-error">{profileError}</p>
          )}

          {profileMessage && (
            <p className="cc-account-success">{profileMessage}</p>
          )}

          <button
            className="cc-account-primary"
            type="submit"
            disabled={savingProfile}
          >
            <Save size={16} />
            {savingProfile ? 'Menyimpan...' : 'Simpan profil'}
          </button>
        </form>

        <form className="cc-account-section" onSubmit={savePassword}>
          <div className="cc-account-section-title">
            <KeyRound size={18} />
            <div>
              <strong>Keamanan password</strong>
              <span>Password baru minimal 8 karakter.</span>
            </div>
          </div>

          <label>
            Password baru
            <input
              type="password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder="Masukkan password baru"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>

          <label>
            Konfirmasi password baru
            <input
              type="password"
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
              placeholder="Ulangi password baru"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>

          {passwordError && (
            <p className="cc-account-error">{passwordError}</p>
          )}

          {passwordMessage && (
            <p className="cc-account-success">{passwordMessage}</p>
          )}

          <button
            className="cc-account-primary"
            type="submit"
            disabled={savingPassword}
          >
            <KeyRound size={16} />
            {savingPassword ? 'Memperbarui...' : 'Ubah password'}
          </button>
        </form>

        <div className="cc-account-footer">
          <div className="cc-account-footer-copy">
            <Settings size={17} />
            <span>
              Pengaturan akun tersimpan melalui Supabase Auth.
            </span>
          </div>

          <button
            type="button"
            className="cc-account-logout"
            onClick={logout}
            disabled={loggingOut}
          >
            <LogOut size={16} />
            {loggingOut ? 'Keluar...' : 'Logout'}
          </button>
        </div>
      </section>
    </div>
  )
}
