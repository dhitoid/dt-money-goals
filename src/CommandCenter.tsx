import AccountSettings from './AccountSettings'
import WebsiteManager from './WebsiteManager'
import { useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Globe,
  Info,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  Server,
  Sparkles,
  Target,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'

import { supabase } from './lib/supabase'
import PropertyCRM from './PropertyCRM'
import ModuleAccessModal, { useModuleEntitlements, type ModuleKey } from './ModuleAccess'

type Transaction = {
  id: string
  title: string
  type: 'income' | 'expense'
  amount: number
  date: string
  space: 'personal' | 'business'
}

type Goal = {
  id: string
  name: string
  target: number
  saved: number
  deadline: string | null
}

type Props = {
  user: User
  onOpenFinance: () => void
}

type SignalStatus = 'checking' | 'online' | 'offline' | 'server'

type SmartSignal = {
  id: string
  type: 'warning' | 'info' | 'success'
  title: string
  message: string
}

const formatRupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value)

const getDateString = (date: Date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const getMonthStart = (date: Date) =>
  `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, '0')}-01`

const getPreviousComparableDate = (now: Date) => {
  const previousMonth = new Date(
    now.getFullYear(),
    now.getMonth() - 1,
    1
  )

  const lastDay = new Date(
    previousMonth.getFullYear(),
    previousMonth.getMonth() + 1,
    0
  ).getDate()

  const day = Math.min(now.getDate(), lastDay)

  return getDateString(
    new Date(
      previousMonth.getFullYear(),
      previousMonth.getMonth(),
      day
    )
  )
}

const formatTrialClock = (milliseconds: number) => {
  const totalSeconds = Math.ceil(milliseconds / 1000)
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0')
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0')
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  return `${hours}:${minutes}:${seconds}`
}

const getDaysUntil = (dateString: string) => {
  const target = new Date(`${dateString.slice(0, 10)}T00:00:00Z`)
  const todayString = getDateString(new Date())
  const today = new Date(`${todayString}T00:00:00Z`)

  return Math.round(
    (target.getTime() - today.getTime()) / 86400000
  )
}

export default function CommandCenter({
  user,
  onOpenFinance,
}: Props) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [previousExpense, setPreviousExpense] = useState(0)
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [dashboardUpdatedAt, setDashboardUpdatedAt] = useState<Date | null>(null)
  const [error, setError] = useState('')
  const [showPropertyCRM, setShowPropertyCRM] = useState(false)
  const [showWebsiteManager, setShowWebsiteManager] = useState(false)
  const [showAccountSettings, setShowAccountSettings] = useState(false)
  const [accessModalKey, setAccessModalKey] = useState<ModuleKey | null>(null)
  const { access, accessLoading, accessError, isAdmin, trialActive, trialRemainingMs, hasAccess, refresh: refreshAccess } = useModuleEntitlements(user)
  const handleOpenFinance = () => { if (hasAccess('finance')) onOpenFinance(); else setAccessModalKey('finance') }

  const [signalStatus, setSignalStatus] =
    useState<SignalStatus>('checking')
  const [signalLastCheck, setSignalLastCheck] = useState<Date | null>(null)
  const [signalDetail, setSignalDetail] = useState('')
  const [showSignalDetails, setShowSignalDetails] = useState(false)
  const [signalRefresh, setSignalRefresh] = useState(0)

  const [showAllSignals, setShowAllSignals] = useState(false)
  const [dashboardRefresh, setDashboardRefresh] = useState(0)

  // Load financial data
  useEffect(() => {
    let mounted = true

    async function loadDashboard() {
      setLoading(true)
      setError('')

      const now = new Date()
      const currentStart = getMonthStart(now)
      const currentEnd = getDateString(now)

      const previousStart = getMonthStart(
        new Date(now.getFullYear(), now.getMonth() - 1, 1)
      )
      const previousEnd = getPreviousComparableDate(now)

      const [
        transactionResult,
        previousTransactionResult,
        goalResult,
      ] = await Promise.all([
        supabase
          .from('transactions')
          .select('id,title,type,amount,date,space')
          .eq('user_id', user.id)
          .gte('date', currentStart)
          .lte('date', currentEnd)
          .order('date', { ascending: false })
          .limit(1000),

        supabase
          .from('transactions')
          .select('amount,type')
          .eq('user_id', user.id)
          .eq('type', 'expense')
          .gte('date', previousStart)
          .lte('date', previousEnd)
          .limit(1000),

        supabase
          .from('goals')
          .select('id,name,target,saved,deadline')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(100),
      ])

      if (!mounted) return

      if (
        transactionResult.error ||
        previousTransactionResult.error ||
        goalResult.error
      ) {
        setError(
          transactionResult.error?.message ||
          previousTransactionResult.error?.message ||
          goalResult.error?.message ||
          'Data dashboard gagal dimuat.'
        )
      }

      setTransactions(
        (transactionResult.data || []) as Transaction[]
      )

      const previousTotal = (
        previousTransactionResult.data || []
      ).reduce(
        (sum, item) => sum + Number(item.amount || 0),
        0
      )

      setPreviousExpense(previousTotal)
      setGoals((goalResult.data || []) as Goal[])
      setDashboardUpdatedAt(new Date())
      setLoading(false)
    }

    void loadDashboard()

    return () => {
      mounted = false
    }
  }, [user.id, dashboardRefresh])

  // Keep dashboard summaries in sync with changes made in other modules.
  // This is additive: if Supabase Realtime is not enabled for these tables,
  // the manual refresh control and normal page reload remain available.
  useEffect(() => {
    const channel = supabase
      .channel(`command-center-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
          filter: `user_id=eq.${user.id}`,
        },
        () => setDashboardRefresh(value => value + 1)
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'goals',
          filter: `user_id=eq.${user.id}`,
        },
        () => setDashboardRefresh(value => value + 1)
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [user.id])

  // System signal monitor
  useEffect(() => {
    let mounted = true
    let timeoutId: ReturnType<typeof setTimeout> | undefined

    const checkConnection = async () => {
      if (!mounted) return

      if (!navigator.onLine) {
        setSignalStatus('offline')
        setSignalDetail('Perangkat tidak terhubung ke internet.')
        setSignalLastCheck(new Date())
        return
      }

      setSignalStatus('checking')
      setSignalDetail('Sedang memeriksa koneksi ke Supabase...')

      const controller = new AbortController()

      timeoutId = setTimeout(() => {
        controller.abort()
      }, 10000)

      try {
        const { error: connectionError } = await supabase
          .from('transactions')
          .select('id')
          .limit(1)
          .abortSignal(controller.signal)

        if (!mounted) return

        if (connectionError) {
          setSignalStatus('server')
          setSignalDetail(
            `Internet tersedia, tetapi Supabase mengembalikan error: ${connectionError.message}`
          )
        } else {
          setSignalStatus('online')
          setSignalDetail(
            'Internet dan koneksi Supabase berfungsi normal.'
          )
        }
      } catch (err) {
        if (!mounted) return

        if (!navigator.onLine) {
          setSignalStatus('offline')
          setSignalDetail('Koneksi internet terputus.')
        } else {
          setSignalStatus('server')
          setSignalDetail(
            err instanceof Error
              ? err.message
              : 'Tidak dapat menghubungi Supabase.'
          )
        }
      } finally {
        if (timeoutId) clearTimeout(timeoutId)

        if (mounted) {
          setSignalLastCheck(new Date())
        }
      }
    }

    const handleOnline = () => void checkConnection()
    const handleOffline = () => {
      setSignalStatus('offline')
      setSignalDetail('Koneksi internet terputus.')
      setSignalLastCheck(new Date())
    }
    const handleFocus = () => void checkConnection()
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkConnection()
      }
    }

    void checkConnection()

    const interval = setInterval(() => {
      void checkConnection()
    }, 30000)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      mounted = false
      clearInterval(interval)
      if (timeoutId) clearTimeout(timeoutId)

      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener(
        'visibilitychange',
        handleVisibility
      )
    }
  }, [signalRefresh])

  const summary = useMemo(() => {
    const income = transactions
      .filter(item => item.type === 'income')
      .reduce((sum, item) => sum + Number(item.amount), 0)

    const expense = transactions
      .filter(item => item.type === 'expense')
      .reduce((sum, item) => sum + Number(item.amount), 0)

    return {
      income,
      expense,
      balance: income - expense,
    }
  }, [transactions])

  // Financial pulse: derived only from existing transaction and goal data.
  const financialPulse = useMemo(() => {
    const spendingRatio = summary.income > 0
      ? Math.round((summary.expense / summary.income) * 100)
      : null
    const totalTarget = goals.reduce((sum, goal) => sum + Math.max(0, Number(goal.target || 0)), 0)
    const totalSaved = goals.reduce((sum, goal) => sum + Math.max(0, Number(goal.saved || 0)), 0)
    const goalProgress = totalTarget > 0
      ? Math.min(100, Math.round((totalSaved / totalTarget) * 100))
      : 0

    return { spendingRatio, totalTarget, totalSaved, goalProgress }
  }, [summary, goals])

  // Smart financial signal engine
  const smartSignals = useMemo<SmartSignal[]>(() => {
    const result: SmartSignal[] = []

    goals.forEach(goal => {
      const target = Number(goal.target || 0)
      const saved = Number(goal.saved || 0)

      if (!goal.deadline || target <= saved) return

      const days = getDaysUntil(goal.deadline)

      if (days < 0) {
        result.push({
          id: `overdue-${goal.id}`,
          type: 'warning',
          title: 'Target melewati deadline',
          message: `${goal.name} sudah melewati deadline ${Math.abs(days)} hari dan belum tercapai.`,
        })
      } else if (days <= 7) {
        result.push({
          id: `deadline-${goal.id}`,
          type: 'warning',
          title: 'Deadline target mendekat',
          message: `${goal.name} memiliki sisa waktu ${days} hari. Progres saat ini ${target > 0 ? Math.round((saved / target) * 100) : 0}%.`,
        })
      }
    })

    if (
      previousExpense > 0 &&
      summary.expense > previousExpense * 1.2
    ) {
      const increase = Math.round(
        ((summary.expense - previousExpense) /
          previousExpense) *
          100
      )

      result.push({
        id: 'expense-increase',
        type: 'warning',
        title: 'Pengeluaran meningkat',
        message: `Pengeluaran periode ini naik ${increase}% dibanding periode yang sama bulan lalu.`,
      })
    }

    if (
      summary.expense > summary.income &&
      summary.expense > 0
    ) {
      result.push({
        id: 'negative-cashflow',
        type: 'warning',
        title: 'Arus kas negatif',
        message: `Pengeluaran lebih besar ${formatRupiah(
          summary.expense - summary.income
        )} daripada pemasukan bulan ini.`,
      })
    }

    if (
      !loading &&
      result.length === 0
    ) {
      result.push({
        id: 'financial-stable',
        type: 'success',
        title: 'Tidak ada masalah terdeteksi',
        message:
          'Belum ditemukan sinyal risiko keuangan berdasarkan data yang tersedia.',
      })
    }

    return result.sort((a, b) => {
      const priority = {
        warning: 0,
        info: 1,
        success: 2,
      }

      return priority[a.type] - priority[b.type]
    })
  }, [goals, previousExpense, summary, loading])

  // Executive briefing: transparent recommendations derived from loaded data.
  const executiveBriefing = useMemo(() => {
    const items: Array<{ id: string; priority: 'high' | 'medium' | 'normal'; title: string; detail: string; action: string }> = []

    if (summary.expense > summary.income && summary.expense > 0) {
      items.push({ id: 'cashflow', priority: 'high', title: 'Pulihkan arus kas bulan ini', detail: `Pengeluaran melampaui pemasukan sebesar ${formatRupiah(summary.expense - summary.income)}. Tinjau transaksi non-esensial sebelum menambah komitmen baru.`, action: 'Tinjau transaksi' })
    } else if (summary.income > 0 && summary.expense / summary.income >= 0.8) {
      items.push({ id: 'spending', priority: 'medium', title: 'Jaga ruang kas tetap aman', detail: `Sekitar ${Math.round((summary.expense / summary.income) * 100)}% pemasukan sudah terpakai. Evaluasi pengeluaran berikutnya agar saldo tidak tertekan.`, action: 'Buka Finance' })
    }

    const urgentGoal = goals
      .filter(goal => goal.deadline && Number(goal.target || 0) > Number(goal.saved || 0))
      .map(goal => ({ ...goal, days: getDaysUntil(goal.deadline as string) }))
      .filter(goal => goal.days <= 14)
      .sort((a, b) => a.days - b.days)[0]

    if (urgentGoal) {
      items.push({ id: 'goal', priority: urgentGoal.days < 0 ? 'high' : 'medium', title: urgentGoal.days < 0 ? 'Evaluasi target yang terlambat' : 'Prioritaskan target terdekat', detail: `${urgentGoal.name} ${urgentGoal.days < 0 ? `melewati deadline ${Math.abs(urgentGoal.days)} hari` : `memiliki sisa waktu ${urgentGoal.days} hari`}. Periksa nominal dan jadwal pencapaiannya.`, action: 'Kelola target' })
    }

    if (items.length === 0) {
      items.push({ id: 'maintain', priority: 'normal', title: 'Pertahankan ritme yang sehat', detail: transactions.length === 0 ? 'Belum ada transaksi bulan ini. Catat pemasukan dan pengeluaran agar rekomendasi berikutnya lebih akurat.' : 'Belum ada risiko utama yang terdeteksi dari transaksi dan target yang tersedia. Lanjutkan pencatatan secara konsisten.', action: 'Lihat Finance' })
    }

    return items.slice(0, 3)
  }, [summary, goals, transactions])

const fullName =
  typeof user.user_metadata?.full_name === 'string'
    ? user.user_metadata.full_name.trim()
    : ''

const username =
  typeof user.user_metadata?.username === 'string'
    ? user.user_metadata.username.trim()
    : user.email?.split('@')[0] || 'Pengguna'

const displayName = fullName || username

  const signalConfig = {
    checking: {
      label: 'MEMERIKSA',
      description: 'Memeriksa sistem...',
      className: 'checking',
      icon: LoaderCircle,
    },
    online: {
      label: 'ALL SYSTEMS ONLINE',
      description: 'Internet dan Supabase normal',
      className: 'online',
      icon: Wifi,
    },
    offline: {
      label: 'OFFLINE',
      description: 'Internet terputus',
      className: 'offline',
      icon: WifiOff,
    },
    server: {
      label: 'SERVER ISSUE',
      description: 'Supabase tidak merespons normal',
      className: 'server',
      icon: Server,
    },
  }[signalStatus]

  const SignalIcon = signalConfig.icon

  if (showPropertyCRM && hasAccess('property_crm')) {
    return (
      <PropertyCRM
        user={user}
        onBack={() => setShowPropertyCRM(false)}
      />
    )
  }

if (showWebsiteManager && hasAccess('website_manager')) {
  return (
    <WebsiteManager
      user={user}
      onBack={() => setShowWebsiteManager(false)}
    />
  )
}

  const modules = [
    {
      title: 'Property CRM',
      description: 'Kelola prospek dan follow-up properti.',
      icon: BriefcaseBusiness,
      active: hasAccess('property_crm'),
      accessKey: 'property_crm' as ModuleKey,
    },
    {
      title: 'Finance',
      description: 'Transaksi, laporan, dan target keuangan.',
      icon: Wallet,
      active: hasAccess('finance'),
      accessKey: 'finance' as ModuleKey,
    },
    {
      title: 'Website Manager',
      description: 'Kelola proyek dan layanan website.',
      icon: Globe,
      active: hasAccess('website_manager'),
      accessKey: 'website_manager' as ModuleKey,
    },
    {
      title: 'DT NFC ID',
      description: 'Pantau produk dan penjualan.',
      icon: CreditCard,
      active: false,
    },
    {
      title: 'Planner',
      description: 'Atur jadwal dan prioritas pekerjaan.',
      icon: CalendarDays,
      active: false,
    },
  ]

  return (
    <div className="cc-page">
      <header className="cc-header">
        <div className="cc-brand">
          <div className="cc-brand-mark">D</div>
          <div>
            <strong>DT COMMAND CENTER</strong>
            <span>EXECUTIVE WORKSPACE</span>
          </div>
        </div>

        <div className="cc-header-right">
          <button
            className={`cc-signal-pill ${signalConfig.className}`}
            onClick={() =>
              setShowSignalDetails(value => !value)
            }
          >
            <SignalIcon size={15} />
            <span>{signalConfig.label}</span>
          </button>

          <button
            type="button"
            className="cc-user cc-user-button"
            onClick={() => setShowAccountSettings(true)}
            aria-label="Buka pengaturan akun"
          >
            <div className="cc-avatar">
              {displayName.charAt(0).toUpperCase()}
            </div>

            <span>
              <strong>{displayName}</strong>
              <small>@{username}</small>
            </span>
          </button>
        </div>
      </header>

      {accessModalKey && <ModuleAccessModal user={user} moduleKey={accessModalKey} onClose={() => setAccessModalKey(null)} onAccessChanged={() => void refreshAccess()} />}

      {isAdmin && <button type="button" className="cc-admin-payments" onClick={() => setAccessModalKey('finance')}>Verifikasi pembayaran</button>}

      {showAccountSettings && (
        <AccountSettings
          user={user}
          onClose={() => setShowAccountSettings(false)}
        />
      )}

      {showSignalDetails && (
        <div className="cc-signal-overlay">
          <div className="cc-signal-card">
            <div className="cc-signal-card-heading">
              <div>
                <span className="cc-eyebrow">
                  SYSTEM MONITOR
                </span>
                <h3>Status koneksi sistem</h3>
              </div>

              <button
                className="cc-icon-button"
                onClick={() => setShowSignalDetails(false)}
                aria-label="Tutup"
              >
                <X size={19} />
              </button>
            </div>

            <div className={`cc-signal-status ${signalConfig.className}`}>
              <SignalIcon size={22} />
              <div>
                <strong>{signalConfig.label}</strong>
                <span>{signalConfig.description}</span>
              </div>
            </div>

            <p className="cc-signal-detail">
              {signalDetail}
            </p>

            <small className="cc-signal-time">
              Pemeriksaan terakhir:{' '}
              {signalLastCheck
                ? signalLastCheck.toLocaleTimeString('id-ID')
                : 'Belum ada'}
            </small>

            <button
              className="cc-signal-refresh"
              onClick={() => {
                setSignalRefresh(value => value + 1)
              }}
              disabled={signalStatus === 'checking'}
            >
              <RefreshCw size={16} />
              Periksa sekarang
            </button>
          </div>
        </div>
      )}

      <main className="cc-content">
        <section className="cc-welcome">
          <span className="cc-eyebrow">
            EXECUTIVE OVERVIEW
          </span>

          <h1>Selamat datang, {displayName}.</h1>

          <p>
            Semua aktivitas dan keuangan dalam satu pusat kendali.
          </p>

          <div className="cc-date">
            <CalendarDays size={15} />
            {new Date().toLocaleDateString('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
        </section>

        {error && (
          <div className="cc-error">
            Gagal memuat sebagian data: {error}
          </div>
        )}

        {/* SMART SIGNALS */}
        <section className="cc-section">
          <div className="cc-section-heading">
            <div>
              <h2>Smart signals</h2>
              <p>
                Deteksi otomatis kondisi keuangan dan target.
              </p>
            </div>

            <span className="cc-signal-count">
              {loading ? 'MEMERIKSA' : `${smartSignals.length} SINYAL`}
            </span>
          </div>

          {loading ? (
            <div className="cc-loading">
              <LoaderCircle size={18} />
              Menganalisis data keuangan...
            </div>
          ) : (
            <div className="cc-smart-signals">
              {smartSignals
                .slice(0, showAllSignals ? undefined : 3)
                .map(signal => {
                  const Icon =
                    signal.type === 'warning'
                      ? AlertTriangle
                      : signal.type === 'success'
                        ? CheckCircle2
                        : Info

                  return (
                    <article
                      key={signal.id}
                      className={`cc-smart-signal ${signal.type}`}
                    >
                      <div className="cc-smart-signal-icon">
                        <Icon size={19} />
                      </div>

                      <div className="cc-smart-signal-copy">
                        <strong>{signal.title}</strong>
                        <p>{signal.message}</p>
                      </div>
                    </article>
                  )
                })}
            </div>
          )}

          {!loading && smartSignals.length > 3 && (
            <button
              className="cc-panel-link"
              onClick={() => setShowAllSignals(value => !value)}
            >
              {showAllSignals
                ? 'Tampilkan lebih sedikit'
                : 'Lihat semua sinyal'}
              <ChevronRight size={15} />
            </button>
          )}
        </section>

        {/* EXECUTIVE ASSISTANT */}
        <section className="cc-section cc-assistant-section">
          <div className="cc-assistant-card">
            <div className="cc-assistant-heading">
              <div className="cc-assistant-mark"><Sparkles size={20} /></div>
              <div>
                <span className="cc-assistant-eyebrow">DT INTELLIGENCE</span>
                <h2>Executive Assistant</h2>
                <p>Ringkasan prioritas berdasarkan data yang tersedia.</p>
              </div>
              <span className="cc-assistant-mode">AUTO ANALYSIS</span>
            </div>
            {loading ? <div className="cc-loading"><LoaderCircle size={18} /> Menyiapkan rekomendasi...</div> : (
              <div className="cc-assistant-list">
                {executiveBriefing.map((item, index) => (
                  <article className={`cc-assistant-item ${item.priority}`} key={item.id}>
                    <div className="cc-assistant-number">0{index + 1}</div>
                    <div className="cc-assistant-copy">
                      <div className="cc-assistant-title-row"><strong>{item.title}</strong><span>{item.priority === 'high' ? 'PRIORITAS TINGGI' : item.priority === 'medium' ? 'PERLU DIPANTAU' : 'REKOMENDASI'}</span></div>
                      <p>{item.detail}</p>
                    </div>
                    <button type="button" className="cc-assistant-action" onClick={handleOpenFinance}>{item.action}<ChevronRight size={14} /></button>
                  </article>
                ))}
              </div>
            )}
            <div className="cc-assistant-footnote">Analisis otomatis berbasis transaksi dan target yang sudah tersimpan. Bukan model AI generatif.</div>
          </div>
        </section>

        {/* FINANCE SUMMARY */}
        <section className="cc-section">
          <div className="cc-section-heading">
            <div>
              <h2>Ringkasan keuangan</h2>
              <p aria-live="polite">
                {dashboardUpdatedAt
                  ? `Data diperbarui pukul ${dashboardUpdatedAt.toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : 'Akumulasi transaksi bulan berjalan.'}
              </p>
            </div>

            <div className="cc-heading-actions">
              <button
                type="button"
                className="cc-link cc-refresh-link"
                onClick={() => setDashboardRefresh(value => value + 1)}
                disabled={loading}
                aria-label="Perbarui ringkasan dashboard"
              >
                <RefreshCw size={14} />
                Perbarui
              </button>
              <button
                className="cc-link"
                onClick={handleOpenFinance}
              >
                Buka Finance <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="cc-stats">
            <article className="cc-stat">
              <div className="cc-stat-label">
                <span>Pemasukan</span>
                <div className="cc-stat-icon income">
                  <ArrowDownLeft size={18} />
                </div>
              </div>

              <strong>
                {loading
                  ? 'Memuat...'
                  : formatRupiah(summary.income)}
              </strong>

              <small>Bulan ini</small>
            </article>

            <article className="cc-stat">
              <div className="cc-stat-label">
                <span>Pengeluaran</span>
                <div className="cc-stat-icon expense">
                  <ArrowUpRight size={18} />
                </div>
              </div>

              <strong>
                {loading
                  ? 'Memuat...'
                  : formatRupiah(summary.expense)}
              </strong>

              <small>Bulan ini</small>
            </article>

            <article className="cc-stat cc-stat-featured">
              <div className="cc-stat-label">
                <span>Arus kas bersih</span>
                <div className="cc-stat-icon net">
                  <Wallet size={18} />
                </div>
              </div>

              <strong>
                {loading
                  ? 'Memuat...'
                  : formatRupiah(summary.balance)}
              </strong>

              <small>Pemasukan dikurangi pengeluaran</small>
            </article>
          </div>
        </section>

        {/* FINANCIAL PULSE */}
        <section className="cc-section cc-pulse-section">
          <div className="cc-section-heading">
            <div>
              <h2>Financial pulse</h2>
              <p>Gambaran cepat efisiensi arus kas dan progres target.</p>
            </div>
            <span className="cc-pulse-live"><span /> LIVE DATA</span>
          </div>

          <div className="cc-pulse-grid">
            <article className="cc-pulse-card">
              <span className="cc-pulse-label">Rasio pengeluaran</span>
              <strong>{loading ? '—' : financialPulse.spendingRatio === null ? 'Belum ada data' : `${financialPulse.spendingRatio}%`}</strong>
              <div className="cc-pulse-track"><span style={{ width: `${Math.min(100, financialPulse.spendingRatio ?? 0)}%` }} /></div>
              <small>{financialPulse.spendingRatio === null ? 'Tambahkan pemasukan untuk menghitung rasio.' : financialPulse.spendingRatio > 100 ? 'Pengeluaran melampaui pemasukan.' : 'Porsi pemasukan yang sudah digunakan.'}</small>
            </article>

            <article className="cc-pulse-card">
              <span className="cc-pulse-label">Sisa arus kas</span>
              <strong className={summary.balance < 0 ? 'negative' : 'positive'}>{loading ? '—' : formatRupiah(summary.balance)}</strong>
              <small>{summary.balance < 0 ? 'Defisit berdasarkan transaksi bulan ini.' : 'Pemasukan dikurangi pengeluaran bulan ini.'}</small>
            </article>

            <article className="cc-pulse-card">
              <span className="cc-pulse-label">Progres seluruh target</span>
              <strong>{loading ? '—' : `${financialPulse.goalProgress}%`}</strong>
              <div className="cc-pulse-track goal"><span style={{ width: `${financialPulse.goalProgress}%` }} /></div>
              <small>{goals.length === 0 ? 'Belum ada target aktif.' : `${goals.length} target · ${formatRupiah(financialPulse.totalSaved)} dari ${formatRupiah(financialPulse.totalTarget)}`}</small>
            </article>
          </div>
        </section>

        {/* WORKSPACE */}
        <section className="cc-section">
          <div className="cc-section-heading">
            <div>
              <h2>Workspace</h2>
              <p>{isAdmin ? 'Akun administrator · seluruh modul terbuka.' : trialActive ? 'Masa uji coba aktif · seluruh modul terbuka sementara.' : access?.trial_ends_at ? 'Masa uji coba telah berakhir. Buka akses modul sesuai kebutuhan.' : accessError ? 'Status akses belum dapat dimuat. Periksa konfigurasi database.' : 'Memeriksa hak akses modul...'}</p>
            </div>
          </div>

          <div className="cc-modules">
            {modules.map(item => (
              <button
                key={item.title}
                className={`cc-module ${
                  item.active ? 'cc-module-active' : ''
                }`}
onClick={() => {
  if (accessLoading) return
  if (item.title === 'Property CRM') {
    if (hasAccess('property_crm')) setShowPropertyCRM(true)
    else setAccessModalKey('property_crm')
  } else if (item.title === 'Finance') {
    handleOpenFinance()
  } else if (item.title === 'Website Manager') {
    if (hasAccess('website_manager')) setShowWebsiteManager(true)
    else setAccessModalKey('website_manager')
  }
}}
disabled={item.title === 'DT NFC ID' || item.title === 'Planner'}
              >
                <div className="cc-module-icon">
                  <item.icon size={21} />
                </div>

                <div className="cc-module-copy">
                  <strong>{item.title}</strong>
                  <span>{item.description}</span>
                </div>

                {item.accessKey && !item.active ? (
                  <small className="cc-module-locked"><LockKeyhole size={13}/> {accessLoading ? 'CEK AKSES' : 'BUKA AKSES'}</small>
                ) : item.active ? (
                  <div className="cc-module-access-state">
                    <small className="cc-module-unlocked">UNLOCKED</small>
                    {trialActive && <small className="cc-module-trial-clock">TRIAL {formatTrialClock(trialRemainingMs)}</small>}
                    {!trialActive && <ChevronRight size={17} />}
                  </div>
                ) : (
                  <small>SEGERA</small>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* GOALS + ACTIVITIES */}
        <div className="cc-bottom-grid">
          <section className="cc-panel">
            <div className="cc-panel-heading">
              <div>
                <h2>Target keuangan</h2>
                <p>Progres target yang sedang berjalan.</p>
              </div>
              <Target size={20} />
            </div>

            {loading ? (
              <div className="cc-loading">
                <LoaderCircle size={18} />
                Memuat target...
              </div>
            ) : goals.length === 0 ? (
              <div className="cc-empty">
                Belum ada target keuangan.
                <button onClick={handleOpenFinance}>
                  Tambahkan melalui Finance
                </button>
              </div>
            ) : (
              goals.slice(0, 5).map(goal => {
                const percentage =
                  Number(goal.target) > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (Number(goal.saved) /
                            Number(goal.target)) *
                            100
                        )
                      )
                    : 0

                return (
                  <div className="cc-goal" key={goal.id}>
                    <div className="cc-goal-top">
                      <strong>{goal.name}</strong>
                      <span>{percentage}%</span>
                    </div>

                    <div className="cc-progress">
                      <div
                        style={{ width: `${percentage}%` }}
                      />
                    </div>

                    <small>
                      {formatRupiah(Number(goal.saved))} dari{' '}
                      {formatRupiah(Number(goal.target))}
                    </small>
                  </div>
                )
              })
            )}

            <button
              className="cc-panel-link"
              onClick={handleOpenFinance}
            >
              Kelola target <ChevronRight size={15} />
            </button>
          </section>

          <section className="cc-panel">
            <div className="cc-panel-heading">
              <div>
                <h2>Aktivitas terbaru</h2>
                <p>Transaksi bulan ini.</p>
              </div>
              <Sparkles size={20} />
            </div>

            {loading ? (
              <div className="cc-loading">
                <LoaderCircle size={18} />
                Memuat transaksi...
              </div>
            ) : transactions.length === 0 ? (
              <div className="cc-empty">
                Belum ada transaksi bulan ini.
              </div>
            ) : (
              transactions.slice(0, 5).map(item => (
                <div className="cc-activity" key={item.id}>
                  <div
                    className={`cc-activity-icon ${item.type}`}
                  >
                    {item.type === 'income' ? (
                      <ArrowDownLeft size={17} />
                    ) : (
                      <ArrowUpRight size={17} />
                    )}
                  </div>

                  <div className="cc-activity-copy">
                    <strong>{item.title}</strong>
                    <small>
                      {new Date(
                        `${item.date}T00:00:00`
                      ).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                      })}
                      {' · '}
                      {item.space === 'business'
                        ? 'Business'
                        : 'Personal'}
                    </small>
                  </div>

                  <b className={item.type}>
                    {item.type === 'income' ? '+' : '−'}
                    {formatRupiah(Number(item.amount))}
                  </b>
                </div>
              ))
            )}

            <button
              className="cc-panel-link"
              onClick={handleOpenFinance}
            >
              Lihat semua transaksi <ChevronRight size={15} />
            </button>
          </section>
        </div>

        <footer className="cc-footer">
          DT COMMAND CENTER · EXECUTIVE WORKSPACE
        </footer>
      </main>
    </div>
  )
}