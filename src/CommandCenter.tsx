import { useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  ArrowDownLeft,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  CreditCard,
  Globe,
  LoaderCircle,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react'

import { supabase } from './lib/supabase'
import PropertyCRM from './PropertyCRM'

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

const formatRupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value)

const getMonthStart = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, '0')}-01`
}

export default function CommandCenter({
  user,
  onOpenFinance,
}: Props) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showPropertyCRM, setShowPropertyCRM] = useState(false)

  useEffect(() => {
    let mounted = true

    async function loadDashboard() {
      setLoading(true)
      setError('')

      const [transactionResult, goalResult] = await Promise.all([
        supabase
          .from('transactions')
          .select('id,title,type,amount,date,space')
          .eq('user_id', user.id)
          .gte('date', getMonthStart())
          .order('date', { ascending: false })
          .limit(100),

        supabase
          .from('goals')
          .select('id,name,target,saved,deadline')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(5),
      ])

      if (!mounted) return

      if (transactionResult.error || goalResult.error) {
        setError(
          transactionResult.error?.message ||
          goalResult.error?.message ||
          'Data dashboard gagal dimuat.'
        )
      }

      setTransactions(
        (transactionResult.data || []) as Transaction[]
      )

      setGoals((goalResult.data || []) as Goal[])
      setLoading(false)
    }

    void loadDashboard()

    return () => {
      mounted = false
    }
  }, [user.id])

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

  const username = user.email?.split('@')[0] || 'Pengguna'
  if (showPropertyCRM) {
  return (
    <PropertyCRM
      user={user}
      onBack={() => setShowPropertyCRM(false)}
    />
  )
}

  const modules = [
    {
      title: 'Property CRM',
      description: 'Kelola prospek dan follow-up properti.',
      icon: BriefcaseBusiness,
      active: true,
    },
    {
      title: 'Finance',
      description: 'Transaksi, laporan, dan target keuangan.',
      icon: Wallet,
      active: true,
    },
    {
      title: 'DT NFC ID',
      description: 'Pantau produk dan penjualan.',
      icon: CreditCard,
      active: false,
    },
    {
      title: 'Website Manager',
      description: 'Kelola proyek dan layanan website.',
      icon: Globe,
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

        <div className="cc-user">
          <div className="cc-avatar">
            {username.charAt(0).toUpperCase()}
          </div>
          <span>{username}</span>
        </div>
      </header>

      <main className="cc-content">
        <section className="cc-welcome">
          <span className="cc-eyebrow">
            EXECUTIVE OVERVIEW
          </span>

          <h1>Selamat datang, {username}.</h1>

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

        <section className="cc-section">
          <div className="cc-section-heading">
            <div>
              <h2>Ringkasan keuangan</h2>
              <p>Akumulasi transaksi bulan berjalan.</p>
            </div>

            <button
              className="cc-link"
              onClick={onOpenFinance}
            >
              Buka Finance <ChevronRight size={16} />
            </button>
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
                {loading ? 'Memuat...' : formatRupiah(summary.income)}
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
                {loading ? 'Memuat...' : formatRupiah(summary.expense)}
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
                {loading ? 'Memuat...' : formatRupiah(summary.balance)}
              </strong>

              <small>Pemasukan dikurangi pengeluaran</small>
            </article>
          </div>
        </section>

        <section className="cc-section">
          <div className="cc-section-heading">
            <div>
              <h2>Workspace</h2>
              <p>Pilih modul yang ingin kamu kelola.</p>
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
                  if (item.title === 'Property CRM') {
                    setShowPropertyCRM(true)
                  } else if (item.title === 'Finance') {
                    onOpenFinance()
                  }
                }}
                disabled={!item.active}
              >
                <div className="cc-module-icon">
                  <item.icon size={21} />
                </div>

                <div className="cc-module-copy">
                  <strong>{item.title}</strong>
                  <span>{item.description}</span>
                </div>

                {item.active ? (
                  <ChevronRight size={19} />
                ) : (
                  <small>SEGERA</small>
                )}
              </button>
            ))}
          </div>
        </section>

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
                <button onClick={onOpenFinance}>
                  Tambahkan melalui Finance
                </button>
              </div>
            ) : (
              goals.map(goal => {
                const percentage = goal.target > 0
                  ? Math.min(
                      100,
                      Math.round(
                        (Number(goal.saved) / Number(goal.target)) * 100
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
                      <div style={{ width: `${percentage}%` }} />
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
              onClick={onOpenFinance}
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
              onClick={onOpenFinance}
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