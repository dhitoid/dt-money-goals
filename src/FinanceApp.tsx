import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { motion } from 'framer-motion'
import {
  ArrowDownLeft,
  ArrowUpRight,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronDown,
  CircleHelp,
  Download,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  Settings,
  Target,
  Wallet,
  X,
  Laptop,
  Building2,
  CreditCard,
  TrendingUp,
  ReceiptText,
  CalendarDays,
  Sparkles,
  SlidersHorizontal,
  Trash2,
  AlertTriangle,
  Pencil,
  LogOut,
  Bell,
  CheckCheck,
  Wifi,
  WifiOff,
  LoaderCircle,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type {
  FinanceTransaction,
  Goal,
  SpaceType,
  TransactionType,
} from './types'

const money = (n: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n)

const formatAmountInput = (value: string) => {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  return new Intl.NumberFormat('id-ID').format(Number(digits))
}

const parseAmount = (value: string) =>
  Number(value.replace(/\D/g, ''))

const getLocalDate = () => {
  const now = new Date()
  const offset = now.getTimezoneOffset()
  return new Date(now.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10)
}

const initialChart = [
  { day: 'Sen', income: 0, expense: 0 },
  { day: 'Sel', income: 0, expense: 0 },
  { day: 'Rab', income: 0, expense: 0 },
  { day: 'Kam', income: 0, expense: 0 },
  { day: 'Jum', income: 0, expense: 0 },
  { day: 'Sab', income: 0, expense: 0 },
  { day: 'Min', income: 0, expense: 0 },
]

type Page =
  | 'Overview'
  | 'Transaksi'
  | 'Target Keuangan'
  | 'Laporan'
  | 'Pengaturan'

type DeleteRequest =
  | {
      type: 'transaction'
      id: string
      title: string
      detail: string
    }
  | {
      type: 'goal'
      id: string
      title: string
      detail: string
    }
  | null

type NotificationItem = {
  id: string
  type: 'warning' | 'success' | 'info'
  title: string
  message: string
  date: string
}

const emptyGoalForm = {
  name: '',
  target: '',
  saved: '',
  deadline: '',
}

const emptyTransactionForm = {
  title: '',
  amount: '',
  type: 'income' as TransactionType,
  category: 'Penjualan',
  source: 'DT NFC ID',
  date: getLocalDate(),
}

export default function FinanceApp({ user }: { user: User }) {
  const [page, setPage] = useState<Page>('Overview')
  const [space, setSpace] = useState<SpaceType>('personal')
  const [menuOpen, setMenuOpen] = useState(false)

  const [showNotifications, setShowNotifications] = useState(false)
  const [readNotifications, setReadNotifications] = useState<string[]>([])

  const [showForm, setShowForm] = useState(false)
  const [showGoalForm, setShowGoalForm] = useState(false)

  const [editingTransactionId, setEditingTransactionId] =
    useState<string | null>(null)

  const [editingGoalId, setEditingGoalId] =
    useState<string | null>(null)

  const [deleteRequest, setDeleteRequest] =
    useState<DeleteRequest>(null)

  const [transactions, setTransactions] =
    useState<FinanceTransaction[]>([])

  const [goals, setGoals] = useState<Goal[]>([])

  const [cloudLoading, setCloudLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [loadError, setLoadError] = useState('')
  type ConnectionStatus =
    | 'checking'
    | 'online'
    | 'offline'
    | 'server'

  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('checking')
  const [connectionCheckedAt, setConnectionCheckedAt] =
    useState<Date | null>(null)
  const [showConnectionDetails, setShowConnectionDetails] =
    useState(false)
  const [manualChecking, setManualChecking] = useState(false)

  const connectionControllerRef =
    useRef<AbortController | null>(null)
  const connectionCheckingRef = useRef(false)

  const [query, setQuery] = useState('')
  const [reportMonth, setReportMonth] =
    useState(getLocalDate().slice(0, 7))

  const [form, setForm] = useState(emptyTransactionForm)
  const [goalForm, setGoalForm] = useState(emptyGoalForm)

  // =========================================
  // SMART CONNECTION MONITOR
  // =========================================

  const checkConnection = useCallback(async () => {
    // Hindari pemeriksaan ganda dari interval, event, dan tombol manual.
    if (connectionCheckingRef.current) return

    connectionCheckingRef.current = true
    setConnectionStatus('checking')

    // navigator.onLine hanya mendeteksi status jaringan perangkat.
    // Tes Supabase di bawah memastikan layanan database benar-benar bisa diakses.
    if (!navigator.onLine) {
      setConnectionStatus('offline')
      setConnectionCheckedAt(new Date())
      setManualChecking(false)
      connectionCheckingRef.current = false
      return
    }

    const controller = new AbortController()
    connectionControllerRef.current = controller

    const timeout = window.setTimeout(() => {
      controller.abort()
    }, 10000)

    try {
      const { error } = await supabase
        .from('transactions')
        .select('id')
        .limit(1)
        .abortSignal(controller.signal)

      if (error) {
        // Respons HTTP dari Supabase diterima, tetapi query gagal.
        const status = (error as { status?: number }).status

        setConnectionStatus(
          typeof status === 'number' ? 'server' : 'offline'
        )
      } else {
        setConnectionStatus('online')
      }
    } catch (error) {
      console.warn('Pemeriksaan koneksi gagal:', error)
      setConnectionStatus('offline')
    } finally {
      window.clearTimeout(timeout)

      if (connectionControllerRef.current === controller) {
        connectionControllerRef.current = null
      }

      setConnectionCheckedAt(new Date())
      setManualChecking(false)
      connectionCheckingRef.current = false
    }
  }, [])

  // Pemeriksaan otomatis dan pemantauan perubahan jaringan.
  useEffect(() => {
    let active = true

    const runCheck = () => {
      if (!active) return
      void checkConnection()
    }

    const handleOnline = () => {
      runCheck()
    }

    const handleOffline = () => {
      connectionControllerRef.current?.abort()
      setConnectionStatus('offline')
      setConnectionCheckedAt(new Date())
      setManualChecking(false)
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runCheck()
      }
    }

    // Pemeriksaan pertama saat komponen aktif.
    runCheck()

    // Periksa ulang setiap 30 detik.
    const interval = window.setInterval(runCheck, 30000)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', handleVisibility)

    return () => {
      active = false
      window.clearInterval(interval)

      connectionControllerRef.current?.abort()
      connectionControllerRef.current = null

      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', handleVisibility)
    }
  }, [checkConnection])

  // Pemeriksaan manual dari panel detail koneksi.
  async function refreshConnection() {
    if (connectionCheckingRef.current) return

    setManualChecking(true)
    await checkConnection()
  }

  // =========================================
  // LOAD DATA DARI SUPABASE
  // =========================================

  useEffect(() => {
    let active = true

    async function loadCloudData() {
      setCloudLoading(true)
      setLoadError('')

      try {
        const [transactionResult, goalResult] = await Promise.all([
          supabase
            .from('transactions')
            .select('*')
            .eq('user_id', user.id)
            .order('date', { ascending: false }),

          supabase
            .from('goals')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false }),
        ])

        if (transactionResult.error) {
          throw transactionResult.error
        }

        if (goalResult.error) {
          throw goalResult.error
        }

        if (!active) return

        setTransactions(
          (transactionResult.data ?? []).map(item => ({
            id: item.id,
            title: item.title,
            category: item.category,
            source: item.source,
            type: item.type,
            amount: Number(item.amount),
            date: item.date,
            space: item.space,
          }))
        )

        setGoals(
          (goalResult.data ?? []).map(item => ({
            id: item.id,
            name: item.name,
            target: Number(item.target),
            saved: Number(item.saved),
            deadline: item.deadline ?? '',
          }))
        )
      } catch (error) {
        console.error('Gagal memuat data:', error)

        if (active) {
          setLoadError(
            'Data gagal dimuat. Periksa koneksi internet atau konfigurasi Supabase.'
          )
        }
      } finally {
        if (active) {
          setCloudLoading(false)
        }
      }
    }

    loadCloudData()

    return () => {
      active = false
    }
  }, [user.id])

  // =========================================
  // DATA WORKSPACE
  // =========================================

  const visible = useMemo(
    () => transactions.filter(t => t.space === space),
    [transactions, space]
  )

  // Goals tetap global karena tabel goals belum memiliki kolom space.
  const visibleGoals = goals

  const income = visible
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0)

  const expense = visible
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0)

  const net = income - expense

  const filtered = visible.filter(t =>
    `${t.title} ${t.category} ${t.source}`
      .toLowerCase()
      .includes(query.toLowerCase())
  )

  // =========================================
  // SMART NOTIFICATION ENGINE
  // =========================================

  const notifications = useMemo<NotificationItem[]>(() => {
    const today = getLocalDate()
    const currentDate = new Date(`${today}T00:00:00`)
    const currentMonth = today.slice(0, 7)
    const currentDay = Number(today.slice(8, 10))

    // Menghindari kesalahan tanggal akhir bulan.
    const previousDate = new Date(currentDate)
    previousDate.setDate(1)
    previousDate.setMonth(previousDate.getMonth() - 1)

    const previousMonth = [
      previousDate.getFullYear(),
      String(previousDate.getMonth() + 1).padStart(2, '0'),
    ].join('-')

    const currentMonthExpense = visible
      .filter(
        t =>
          t.type === 'expense' &&
          t.date.startsWith(currentMonth)
      )
      .reduce((sum, t) => sum + t.amount, 0)

    const previousMonthExpense = visible
      .filter(
        t =>
          t.type === 'expense' &&
          t.date.startsWith(previousMonth) &&
          Number(t.date.slice(8, 10)) <= currentDay
      )
      .reduce((sum, t) => sum + t.amount, 0)

    const currentMonthIncome = visible
      .filter(
        t =>
          t.type === 'income' &&
          t.date.startsWith(currentMonth)
      )
      .reduce((sum, t) => sum + t.amount, 0)

    const results: NotificationItem[] = []

    // DEADLINE TARGET
    goals.forEach(goal => {
      if (!goal.deadline || goal.saved >= goal.target) return

      const deadline = new Date(`${goal.deadline}T00:00:00`)

      const remaining = Math.ceil(
        (deadline.getTime() - currentDate.getTime()) /
          (1000 * 60 * 60 * 24)
      )

      if (remaining < 0) {
        results.push({
          id: `goal-overdue-${goal.id}`,
          type: 'warning',
          title: 'Target melewati deadline',
          message:
            `${goal.name} belum tercapai dan deadline sudah terlewati.`,
          date: goal.deadline,
        })
      } else if (remaining <= 7) {
        results.push({
          id: `goal-deadline-${goal.id}`,
          type: 'info',
          title: 'Deadline target mendekat',
          message:
            `${goal.name} memiliki sisa waktu ${remaining} hari.`,
          date: goal.deadline,
        })
      }
    })

    // PENGELUARAN MENINGKAT
    if (
      previousMonthExpense > 0 &&
      currentMonthExpense > previousMonthExpense * 1.2
    ) {
      const increase = Math.round(
        ((currentMonthExpense - previousMonthExpense) /
          previousMonthExpense) *
          100
      )

      results.push({
        id: `expense-increase-${currentMonth}`,
        type: 'warning',
        title: 'Pengeluaran meningkat',
        message:
          `Pengeluaran naik ${increase}% dibanding periode yang sama bulan sebelumnya.`,
        date: today,
      })
    }

    // ARUS KAS NEGATIF
    if (
      currentMonthExpense > currentMonthIncome &&
      currentMonthExpense > 0
    ) {
      results.push({
        id: `negative-cashflow-${currentMonth}`,
        type: 'warning',
        title: 'Arus kas negatif',
        message:
          'Pengeluaran bulan ini lebih besar daripada pemasukan.',
        date: today,
      })
    }

    return results.sort((a, b) => {
      const priority = {
        warning: 0,
        info: 1,
        success: 2,
      }

      return priority[a.type] - priority[b.type]
    })
  }, [visible, goals])

  const unreadNotifications = notifications.filter(
    notification =>
      !readNotifications.includes(notification.id)
  )

  function markAllNotificationsRead() {
    setReadNotifications(
      notifications.map(item => item.id)
    )
  }

  // =========================================
  // LAPORAN KEUANGAN
  // =========================================

  const reportTransactions = visible.filter(t =>
    t.date.startsWith(reportMonth)
  )

  const reportIncome = reportTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0)

  const reportExpense = reportTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0)

  const reportNet = reportIncome - reportExpense

  const expenseCategories = Object.values(
    reportTransactions
      .filter(t => t.type === 'expense')
      .reduce(
        (
          result,
          transaction
        ) => {
          const category = transaction.category || 'Lainnya'

          if (!result[category]) {
            result[category] = {
              name: category,
              amount: 0,
              count: 0,
            }
          }

          result[category].amount += transaction.amount
          result[category].count += 1

          return result
        },
        {} as Record<
          string,
          {
            name: string
            amount: number
            count: number
          }
        >
      )
  ).sort((a, b) => b.amount - a.amount)

  const highestExpenseCategory = expenseCategories[0]

  const monthlyTrend = Array.from(
    { length: 6 },
    (_, index) => {
      const date = new Date()
      date.setDate(1)
      date.setMonth(date.getMonth() - (5 - index))

      const key = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
      ].join('-')

      const monthTransactions = visible.filter(t =>
        t.date.startsWith(key)
      )

      return {
        month: date.toLocaleDateString('id-ID', {
          month: 'short',
        }),
        income: monthTransactions
          .filter(t => t.type === 'income')
          .reduce((sum, t) => sum + t.amount, 0),
        expense: monthTransactions
          .filter(t => t.type === 'expense')
          .reduce((sum, t) => sum + t.amount, 0),
      }
    }
  )

  // =========================================
  // CHART OVERVIEW
  // =========================================

  const chartData = initialChart.map((item, index) => {
    const day = new Date()
    day.setHours(0, 0, 0, 0)
    day.setDate(day.getDate() - (6 - index))

    const dateKey = [
      day.getFullYear(),
      String(day.getMonth() + 1).padStart(2, '0'),
      String(day.getDate()).padStart(2, '0'),
    ].join('-')

    return {
      ...item,
      income: visible
        .filter(
          t => t.type === 'income' && t.date === dateKey
        )
        .reduce((sum, t) => sum + t.amount, 0),
      expense: visible
        .filter(
          t => t.type === 'expense' && t.date === dateKey
        )
        .reduce((sum, t) => sum + t.amount, 0),
    }
  })

  // =========================================
  // FORM TRANSAKSI
  // =========================================

  function openAddTransaction() {
    setEditingTransactionId(null)

    setForm({
      ...emptyTransactionForm,
      source: space === 'business' ? 'DT NFC ID' : 'Pribadi',
      date: getLocalDate(),
    })

    setShowForm(true)
  }

  function openEditTransaction(transaction: FinanceTransaction) {
    setEditingTransactionId(transaction.id)

    setForm({
      title: transaction.title,
      amount: formatAmountInput(String(transaction.amount)),
      type: transaction.type,
      category: transaction.category,
      source: transaction.source,
      date: transaction.date,
    })

    setShowForm(true)
  }

  function closeTransactionForm() {
    if (saving) return

    setShowForm(false)
    setEditingTransactionId(null)

    setForm({
      ...emptyTransactionForm,
      source: space === 'business' ? 'DT NFC ID' : 'Pribadi',
      date: getLocalDate(),
    })
  }

  async function addTransaction() {
    const amount = parseAmount(form.amount)

    if (
      !form.title.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      window.alert(
        'Lengkapi nama transaksi dan nominal dengan benar.'
      )
      return
    }

    if (!form.date) {
      window.alert('Pilih tanggal transaksi.')
      return
    }

    setSaving(true)

    try {
      const payload = {
        title: form.title.trim(),
        amount,
        type: form.type,
        category: form.category,
        source: form.source,
        date: form.date,
        space,
      }

      if (editingTransactionId) {
        const { data, error } = await supabase
          .from('transactions')
          .update(payload)
          .eq('id', editingTransactionId)
          .eq('user_id', user.id)
          .select()
          .single()

        if (error) throw error

        const updatedTransaction: FinanceTransaction = {
          id: data.id,
          title: data.title,
          amount: Number(data.amount),
          type: data.type,
          category: data.category,
          source: data.source,
          date: data.date,
          space: data.space,
        }

        setTransactions(previous =>
          previous.map(item =>
            item.id === editingTransactionId
              ? updatedTransaction
              : item
          )
        )
      } else {
        const { data, error } = await supabase
          .from('transactions')
          .insert({
            ...payload,
            user_id: user.id,
          })
          .select()
          .single()

        if (error) throw error

        const newTransaction: FinanceTransaction = {
          id: data.id,
          title: data.title,
          amount: Number(data.amount),
          type: data.type,
          category: data.category,
          source: data.source,
          date: data.date,
          space: data.space,
        }

        setTransactions(previous => [
          newTransaction,
          ...previous,
        ])
      }

      setShowForm(false)
      setEditingTransactionId(null)

      setForm({
        ...emptyTransactionForm,
        source: space === 'business' ? 'DT NFC ID' : 'Pribadi',
        date: getLocalDate(),
      })
    } catch (error) {
      console.error('Gagal menyimpan transaksi:', error)
      window.alert(
        'Transaksi gagal disimpan. Silakan coba lagi.'
      )
    } finally {
      setSaving(false)
    }
  }

  // =========================================
  // FORM TARGET KEUANGAN
  // =========================================

  function openAddGoal() {
    setEditingGoalId(null)
    setGoalForm(emptyGoalForm)
    setShowGoalForm(true)
  }

  function openEditGoal(goal: Goal) {
    setEditingGoalId(goal.id)

    setGoalForm({
      name: goal.name,
      target: formatAmountInput(String(goal.target)),
      saved: formatAmountInput(String(goal.saved)),
      deadline: goal.deadline || '',
    })

    setShowGoalForm(true)
  }

  function closeGoalForm() {
    if (saving) return

    setShowGoalForm(false)
    setEditingGoalId(null)
    setGoalForm(emptyGoalForm)
  }

  async function addOrUpdateGoal() {
    const target = parseAmount(goalForm.target)
    const saved = parseAmount(goalForm.saved)

    if (!goalForm.name.trim()) {
      window.alert('Masukkan nama target keuangan.')
      return
    }

    if (!Number.isFinite(target) || target <= 0) {
      window.alert('Masukkan nominal target yang valid.')
      return
    }

    if (!Number.isFinite(saved) || saved < 0) {
      window.alert('Masukkan nominal tabungan yang valid.')
      return
    }

    setSaving(true)

    try {
      if (editingGoalId) {
        const { data, error } = await supabase
          .from('goals')
          .update({
            name: goalForm.name.trim(),
            target,
            saved,
            deadline: goalForm.deadline || null,
          })
          .eq('id', editingGoalId)
          .eq('user_id', user.id)
          .select()
          .single()

        if (error) throw error

        setGoals(previous =>
          previous.map(goal =>
            goal.id === editingGoalId
              ? {
                  id: data.id,
                  name: data.name,
                  target: Number(data.target),
                  saved: Number(data.saved),
                  deadline: data.deadline ?? '',
                }
              : goal
          )
        )
      } else {
        const { data, error } = await supabase
          .from('goals')
          .insert({
            user_id: user.id,
            name: goalForm.name.trim(),
            target,
            saved,
            deadline: goalForm.deadline || null,
          })
          .select()
          .single()

        if (error) throw error

        const newGoal: Goal = {
          id: data.id,
          name: data.name,
          target: Number(data.target),
          saved: Number(data.saved),
          deadline: data.deadline ?? '',
        }

        setGoals(previous => [newGoal, ...previous])
      }

      closeGoalForm()
    } catch (error) {
      console.error('Gagal menyimpan target:', error)
      window.alert(
        'Target gagal disimpan. Silakan coba lagi.'
      )
    } finally {
      setSaving(false)
    }
  }

  // =========================================
  // UPDATE TABUNGAN TARGET
  // =========================================

  async function updateGoalSaved(goal: Goal) {
    const value = window.prompt(
      `Masukkan total tabungan untuk "${goal.name}" (Rp):`,
      String(goal.saved)
    )

    if (value === null) return

    const amount = Number(value.replace(/\D/g, ''))

    if (!Number.isFinite(amount) || amount < 0) {
      window.alert('Nominal tabungan tidak valid.')
      return
    }

    setSaving(true)

    try {
      const { data, error } = await supabase
        .from('goals')
        .update({ saved: amount })
        .eq('id', goal.id)
        .eq('user_id', user.id)
        .select()
        .single()

      if (error) throw error

      setGoals(previous =>
        previous.map(item =>
          item.id === goal.id
            ? { ...item, saved: Number(data.saved) }
            : item
        )
      )
    } catch (error) {
      console.error('Gagal memperbarui tabungan:', error)
      window.alert(
        'Tabungan gagal diperbarui. Silakan coba lagi.'
      )
    } finally {
      setSaving(false)
    }
  }

  // =========================================
  // HAPUS DATA
  // =========================================

  function requestDeleteTransaction(
    transaction: FinanceTransaction
  ) {
    setDeleteRequest({
      type: 'transaction',
      id: transaction.id,
      title: transaction.title,
      detail:
        `${transaction.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} · ${money(transaction.amount)}`,
    })
  }

  function requestDeleteGoal(goal: Goal) {
    setDeleteRequest({
      type: 'goal',
      id: goal.id,
      title: goal.name,
      detail:
        `Target ${money(goal.target)} · Tabungan ${money(goal.saved)}`,
    })
  }

  async function confirmDelete() {
    if (!deleteRequest || saving) return

    setSaving(true)

    try {
      if (deleteRequest.type === 'transaction') {
        const { error } = await supabase
          .from('transactions')
          .delete()
          .eq('id', deleteRequest.id)
          .eq('user_id', user.id)

        if (error) throw error

        setTransactions(previous =>
          previous.filter(
            item => item.id !== deleteRequest.id
          )
        )
      }

      if (deleteRequest.type === 'goal') {
        const { error } = await supabase
          .from('goals')
          .delete()
          .eq('id', deleteRequest.id)
          .eq('user_id', user.id)

        if (error) throw error

        setGoals(previous =>
          previous.filter(
            item => item.id !== deleteRequest.id
          )
        )
      }

      setDeleteRequest(null)
    } catch (error) {
      console.error('Gagal menghapus data:', error)
      window.alert(
        'Data gagal dihapus. Silakan coba lagi.'
      )
    } finally {
      setSaving(false)
    }
  }

  // =========================================
  // EKSPOR BACKUP JSON
  // =========================================

  function exportData() {
    const data = {
      application: 'DT COMMAND CENTER',
      exportedAt: new Date().toISOString(),
      account: user.email,
      transactions,
      goals,
    }

    const blob = new Blob(
      [JSON.stringify(data, null, 2)],
      { type: 'application/json' }
    )

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')

    a.href = url
    a.download =
      `dt-money-goals-backup-${getLocalDate()}.json`

    document.body.appendChild(a)
    a.click()
    a.remove()

    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  // =========================================
  // EKSPOR LAPORAN CSV
  // =========================================

  function exportReportCSV() {
    if (reportTransactions.length === 0) {
      window.alert(
        'Belum ada transaksi pada periode ini.'
      )
      return
    }

    const rows = [
      [
        'Tanggal',
        'Nama Transaksi',
        'Jenis',
        'Kategori',
        'Sumber',
        'Workspace',
        'Nominal',
      ],
      ...reportTransactions.map(t => [
        t.date,
        t.title,
        t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        t.category,
        t.source,
        space === 'personal'
          ? 'Personal Finance'
          : 'Business Finance',
        String(t.amount),
      ]),
    ]

    const csv = rows
      .map(row =>
        row
          .map(value =>
            `"${String(value).replace(/"/g, '""')}"`
          )
          .join(',')
      )
      .join('\r\n')

    const blob = new Blob(
      ['\uFEFF' + csv],
      { type: 'text/csv;charset=utf-8;' }
    )

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download =
      `dt-money-goals-laporan-${space}-${reportMonth}.csv`

    document.body.appendChild(link)
    link.click()
    link.remove()

    window.setTimeout(() => {
      URL.revokeObjectURL(url)
    }, 1000)
  }

  // =========================================
  // LOGOUT
  // =========================================

  async function handleLogout() {
    if (loggingOut) return

    const confirmed = window.confirm(
      'Apakah kamu yakin ingin keluar dari akun DT COMMAND CENTER?'
    )

    if (!confirmed) return

    setLoggingOut(true)

    try {
      const { error } = await supabase.auth.signOut()

      if (error) throw error
    } catch (error) {
      console.error('Gagal logout:', error)
      window.alert(
        'Gagal keluar dari akun. Silakan coba lagi.'
      )
      setLoggingOut(false)
    }
  }

  // =========================================
  // NAVIGASI
  // =========================================

  const nav: {
    label: Page
    icon: typeof LayoutDashboard
  }[] = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Transaksi', icon: ReceiptText },
    { label: 'Target Keuangan', icon: Target },
    { label: 'Laporan', icon: ChartNoAxesCombined },
    { label: 'Pengaturan', icon: Settings },
  ]

  // =========================================
  // LOADING
  // =========================================

  if (cloudLoading) {
    return (
      <div className="app-shell">
        <div
          className="empty-state"
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <div className="brand-mark">D</div>
          <strong>DT COMMAND CENTER</strong>
          <p>Memuat data keuangan dari cloud...</p>
        </div>
      </div>
    )
  }

  // =========================================
  // MAIN RENDER
  // =========================================

  return (
    <div className="app-shell">
      <aside
        className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}
      >
        <div className="brand">
          <div className="brand-mark">D</div>

          <div>
            <strong>DT COMMAND CENTER</strong>
            <span>GOALS</span>
          </div>

          <button
            className="icon-btn sidebar-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Tutup menu"
          >
            <X size={18} />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <button
          className="workspace-switch"
          onClick={() =>
            setSpace(
              space === 'personal' ? 'business' : 'personal'
            )
          }
        >
          <span className="workspace-icon">
            {space === 'personal'
              ? <Wallet size={17} />
              : <BriefcaseBusiness size={17} />}
          </span>

          <span className="workspace-copy">
            <strong>
              {space === 'personal'
                ? 'Personal Finance'
                : 'Business Finance'}
            </strong>

            <small>
              {space === 'personal'
                ? 'Keuangan pribadi'
                : 'Keuangan bisnis'}
            </small>
          </span>

          <ChevronDown size={16} className="muted" />
        </button>

        <div className="nav-label">MENU UTAMA</div>

        <nav className="side-nav">
          {nav.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-item ${page === label ? 'active' : ''}`}
              onClick={() => {
                setPage(label)
                setMenuOpen(false)
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <CircleHelp size={17} />
            </div>

            <strong>Butuh bantuan?</strong>
            <p>
              Kelola keuangan lebih terarah dengan DT COMMAND CENTER.
            </p>
          </div>

          <div className="profile-row">
            <div className="avatar">
              {(user.email?.[0] || 'D').toUpperCase()}
            </div>

            <div>
              <strong>
                {user.email?.split('@')[0] || 'Pengguna'}
              </strong>
              <small>Akun terhubung</small>
            </div>

            <SlidersHorizontal size={16} className="muted" />
          </div>
        </div>
      </aside>

      {menuOpen && (
        <button
          className="scrim"
          onClick={() => setMenuOpen(false)}
          aria-label="Tutup navigasi"
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-menu"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka menu"
            >
              <Menu size={20} />
            </button>

            <div>
              <div className="eyebrow">
                FINANCIAL WORKSPACE
              </div>
              <h1>
                {page === 'Overview' ? 'Overview' : page}
              </h1>
            </div>
          </div>

          <div className="top-actions">

            <button
              type="button"
              className="connection-indicator"
              onClick={() =>
                setShowConnectionDetails(value => !value)
              }
              aria-expanded={showConnectionDetails}
              aria-label="Lihat detail koneksi"
              title="Status koneksi internet dan Supabase"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                padding: '8px 11px',
                minHeight: 34,
                borderRadius: 30,
                fontSize: 11,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                background:
                  connectionStatus === 'online'
                    ? 'rgba(32,183,122,0.10)'
                    : connectionStatus === 'offline'
                      ? 'rgba(225,80,90,0.10)'
                      : connectionStatus === 'server'
                        ? 'rgba(235,170,50,0.12)'
                        : 'rgba(150,150,150,0.10)',
                color:
                  connectionStatus === 'online'
                    ? '#159765'
                    : connectionStatus === 'offline'
                      ? '#dc4c57'
                      : connectionStatus === 'server'
                        ? '#c28a20'
                        : '#9299a8',
                border:
                  `1px solid ${
                    connectionStatus === 'online'
                      ? 'rgba(32,183,122,0.20)'
                      : connectionStatus === 'offline'
                        ? 'rgba(225,80,90,0.20)'
                        : connectionStatus === 'server'
                          ? 'rgba(235,170,50,0.25)'
                          : 'rgba(150,150,150,0.15)'
                  }`,
              }}
            >
              {connectionStatus === 'online' ? (
                <Wifi size={14} />
              ) : connectionStatus === 'offline' ? (
                <WifiOff size={14} />
              ) : (
                <LoaderCircle
                  size={14}
                  style={{
                    animation: 'dtSpin 1s linear infinite',
                  }}
                />
              )}

              {connectionStatus === 'online'
                ? 'Online'
                : connectionStatus === 'offline'
                  ? 'Offline'
                  : connectionStatus === 'server'
                    ? 'Gangguan'
                    : 'Memeriksa'}
            </button>
            <div className="date-chip">
              <CalendarDays size={15} />
              <span>
                {new Intl.DateTimeFormat('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                }).format(new Date())}
              </span>
            </div>

            <button
              className="notification-trigger"
              onClick={() =>
                setShowNotifications(value => !value)
              }
              aria-label="Buka notifikasi"
              title="Notifikasi"
            >
              <Bell size={19} />

              {unreadNotifications.length > 0 && (
                <span className="notification-count">
                  {unreadNotifications.length > 9
                    ? '9+'
                    : unreadNotifications.length}
                </span>
              )}
            </button>

            <button
              className="primary-btn"
              onClick={openAddTransaction}
            >
              <Plus size={17} />
              <span>Tambah transaksi</span>
            </button>
          </div>
        </header>


        {/* SMART CONNECTION DETAILS */}
        {showConnectionDetails && (
          <div
            className="panel"
            style={{
              margin: '12px 16px',
              padding: 16,
              width: 'calc(100% - 32px)',
              maxWidth: 380,
              marginLeft: 'auto',
              borderRadius: 16,
              boxShadow: '0 12px 35px rgba(15,23,42,0.08)',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  flexShrink: 0,
                  borderRadius: 14,
                  display: 'grid',
                  placeItems: 'center',
                  background:
                    connectionStatus === 'online'
                      ? 'rgba(32,183,122,0.12)'
                      : connectionStatus === 'offline'
                        ? 'rgba(225,80,90,0.12)'
                        : connectionStatus === 'server'
                          ? 'rgba(235,170,50,0.14)'
                          : 'rgba(150,150,150,0.12)',
                  color:
                    connectionStatus === 'online'
                      ? '#159765'
                      : connectionStatus === 'offline'
                        ? '#dc4c57'
                        : connectionStatus === 'server'
                          ? '#c28a20'
                          : '#9299a8',
                }}
              >
                {connectionStatus === 'online' ? (
                  <Wifi size={21} />
                ) : connectionStatus === 'offline' ? (
                  <WifiOff size={21} />
                ) : (
                  <LoaderCircle
                    size={21}
                    style={{
                      animation: 'dtSpin 1s linear infinite',
                    }}
                  />
                )}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>
                  {connectionStatus === 'online'
                    ? 'Koneksi tersedia'
                    : connectionStatus === 'offline'
                      ? 'Tidak dapat terhubung'
                      : connectionStatus === 'server'
                        ? 'Supabase merespons error'
                        : 'Memeriksa koneksi'}
                </strong>

                <p
                  style={{
                    margin: '4px 0 0',
                    fontSize: 12,
                    lineHeight: 1.5,
                    opacity: 0.7,
                  }}
                >
                  {connectionStatus === 'online'
                    ? 'Internet dan database Supabase dapat diakses.'
                    : connectionStatus === 'offline'
                      ? 'Periksa Wi-Fi, data seluler, atau jaringan perangkat.'
                      : connectionStatus === 'server'
                        ? 'Server merespons, tetapi permintaan database mengalami error.'
                        : 'Sedang menguji koneksi perangkat dan Supabase.'}
                </p>
              </div>
            </div>

            <div
              style={{
                marginTop: 16,
                paddingTop: 12,
                borderTop: '1px solid rgba(130,130,130,0.15)',
                fontSize: 11,
                opacity: 0.7,
              }}
            >
              Pemeriksaan terakhir

              <strong
                style={{
                  display: 'block',
                  marginTop: 5,
                  fontSize: 12,
                }}
              >
                {connectionCheckedAt
                  ? connectionCheckedAt.toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })
                  : 'Belum tersedia'}
              </strong>
            </div>

            <button
              type="button"
              className="soft-btn full-btn"
              style={{ marginTop: 13 }}
              onClick={refreshConnection}
              disabled={manualChecking}
            >
              <LoaderCircle
                size={15}
                style={{
                  animation: manualChecking
                    ? 'dtSpin 1s linear infinite'
                    : 'none',
                }}
              />

              {manualChecking
                ? 'Memeriksa koneksi...'
                : 'Periksa sekarang'}
            </button>
          </div>
        )}

        {/* NOTIFICATION PANEL */}
        {showNotifications && (
          <div className="notification-panel">
            <div className="notification-panel-head">
              <div>
                <h3>Notifikasi</h3>
                <p>
                  {unreadNotifications.length} belum dibaca
                </p>
              </div>

              <div className="notification-head-actions">
                {notifications.length > 0 && (
                  <button
                    className="notification-read-btn"
                    onClick={markAllNotificationsRead}
                  >
                    <CheckCheck size={15} />
                    Tandai dibaca
                  </button>
                )}

                <button
                  className="icon-btn"
                  onClick={() => setShowNotifications(false)}
                  aria-label="Tutup notifikasi"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {notifications.length > 0 ? (
              <div className="notification-list">
                {notifications.map(item => (
                  <div
                    className={`notification-item ${item.type} ${
                      readNotifications.includes(item.id)
                        ? 'notification-read'
                        : ''
                    }`}
                    key={item.id}
                  >
                    <div className="notification-item-icon">
                      {item.type === 'warning'
                        ? <AlertTriangle size={18} />
                        : <Bell size={18} />}
                    </div>

                    <div className="notification-item-content">
                      <strong>{item.title}</strong>
                      <p>{item.message}</p>

                      <small>
                        {new Date(
                          `${item.date}T00:00:00`
                        ).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </small>
                    </div>

                    {!readNotifications.includes(item.id) && (
                      <span className="notification-unread-dot" />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="notification-empty">
                <div className="empty-icon">
                  <Bell size={22} />
                </div>

                <strong>Semua aman!</strong>
                <p>
                  Belum ada peringatan keuangan untuk workspace ini.
                </p>
              </div>
            )}
          </div>
        )}

        {loadError && (
          <div
            className="panel"
            style={{ margin: '16px', padding: '16px' }}
          >
            <strong>Gagal memuat data cloud</strong>
            <p>{loadError}</p>

            <button
              className="soft-btn"
              onClick={() => window.location.reload()}
            >
              Muat ulang aplikasi
            </button>
          </div>
        )}

        {/* =====================================
            OVERVIEW
        ===================================== */}

        {page === 'Overview' && (
          <motion.div
            className="content"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="welcome-row">
              <div>
                <h2>Selamat datang kembali.</h2>
                <p>
                  Berikut ringkasan kondisi keuanganmu.
                </p>
              </div>

              <span className="period-pill">
                7 hari terakhir
              </span>
            </div>

            <section className="stats-grid">
              <StatCard
                title="Total pemasukan"
                value={money(income)}
                icon={<ArrowDownLeft size={18} />}
                tone="green"
                note="Akumulasi transaksi tercatat"
              />

              <StatCard
                title="Total pengeluaran"
                value={money(expense)}
                icon={<ArrowUpRight size={18} />}
                tone="red"
                note="Akumulasi transaksi tercatat"
              />

              <StatCard
                title="Selisih bersih"
                value={money(net)}
                icon={<Wallet size={18} />}
                tone="blue"
                note="Pemasukan dikurangi pengeluaran"
              />
            </section>

            <section className="dashboard-grid">
              <div className="panel chart-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Arus kas</h3>
                    <p>
                      Pergerakan pemasukan dan pengeluaran
                    </p>
                  </div>

                  <span className="subtle-pill">7 hari</span>
                </div>

                <div className="chart-legend">
                  <span>
                    <i className="dot green-dot" />
                    Pemasukan
                  </span>
                  <span>
                    <i className="dot red-dot" />
                    Pengeluaran
                  </span>
                </div>

                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={chartData}
                      margin={{
                        top: 8,
                        right: 8,
                        left: -18,
                        bottom: 0,
                      }}
                    >
                      <defs>
                        <linearGradient
                          id="incomeFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#20b77a"
                            stopOpacity={0.18}
                          />
                          <stop
                            offset="95%"
                            stopColor="#20b77a"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>

                      <CartesianGrid
                        stroke="#edf0f5"
                        vertical={false}
                      />

                      <XAxis
                        dataKey="day"
                        tickLine={false}
                        axisLine={false}
                        tick={{
                          fill: '#9299a8',
                          fontSize: 11,
                        }}
                      />

                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={{
                          fill: '#9299a8',
                          fontSize: 10,
                        }}
                        tickFormatter={v =>
                          v >= 1000000
                            ? `${v / 1000000}jt`
                            : v >= 1000
                              ? `${v / 1000}k`
                              : `${v}`
                        }
                      />

                      <Tooltip
                        formatter={v => money(Number(v))}
                      />

                      <Area
                        type="monotone"
                        dataKey="income"
                        name="Pemasukan"
                        stroke="#20b77a"
                        strokeWidth={2.5}
                        fill="url(#incomeFill)"
                      />

                      <Area
                        type="monotone"
                        dataKey="expense"
                        name="Pengeluaran"
                        stroke="#e17d83"
                        strokeWidth={2.5}
                        fill="transparent"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="panel goal-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Target keuangan</h3>
                    <p>Tujuan yang sedang dikejar</p>
                  </div>

                  <div className="goal-icon">
                    <Laptop size={19} />
                  </div>
                </div>

                {visibleGoals.length > 0 ? (
                  <>
                    <div className="goal-name">
                      {visibleGoals[0].name}
                    </div>

                    <div className="goal-amount">
                      {money(visibleGoals[0].saved)}
                      {' '}
                      <span>
                        / {money(visibleGoals[0].target)}
                      </span>
                    </div>

                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              visibleGoals[0].saved /
                                Math.max(
                                  visibleGoals[0].target,
                                  1
                                ) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>

                    <div className="progress-meta">
                      <strong>
                        {Math.min(
                          100,
                          Math.round(
                            visibleGoals[0].saved /
                              Math.max(
                                visibleGoals[0].target,
                                1
                              ) *
                              100
                          )
                        )}% tercapai
                      </strong>

                      <span>
                        Sisa{' '}
                        {money(
                          Math.max(
                            0,
                            visibleGoals[0].target -
                              visibleGoals[0].saved
                          )
                        )}
                      </span>
                    </div>

                    <button
                      className="soft-btn full-btn"
                      onClick={() =>
                        updateGoalSaved(visibleGoals[0])
                      }
                      disabled={saving}
                    >
                      {saving
                        ? 'Menyimpan...'
                        : 'Perbarui tabungan'}
                    </button>
                  </>
                ) : (
                  <div className="empty-state">
                    <strong>Belum ada target</strong>
                    <p>
                      Tambahkan target keuangan pertamamu.
                    </p>
                  </div>
                )}

                <button
                  className="text-btn"
                  onClick={() =>
                    setPage('Target Keuangan')
                  }
                >
                  Lihat semua target
                </button>
              </div>
            </section>

            <section className="panel transactions-panel">
              <div className="panel-heading">
                <div>
                  <h3>Transaksi terbaru</h3>
                  <p>
                    Aktivitas keuangan di workspace ini
                  </p>
                </div>

                <button
                  className="text-btn"
                  onClick={() => setPage('Transaksi')}
                >
                  Lihat semua
                </button>
              </div>

              <TransactionList
                items={visible.slice(0, 5)}
                onDelete={requestDeleteTransaction}
                onEdit={openEditTransaction}
              />
            </section>
          </motion.div>
        )}

        {/* =====================================
            TRANSAKSI
        ===================================== */}

        {page === 'Transaksi' && (
          <div className="content">
            <div className="page-intro">
              <div>
                <h2>Semua transaksi</h2>
                <p>
                  Catat setiap pemasukan dan pengeluaran.
                </p>
              </div>

              <button
                className="primary-btn"
                onClick={openAddTransaction}
              >
                <Plus size={17} />
                Tambah
              </button>
            </div>

            <div className="search-box">
              <Search size={17} />

              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Cari transaksi, kategori, atau sumber..."
              />
            </div>

            <div className="panel transactions-panel">
              <TransactionList
                items={filtered}
                emptyText="Belum ada transaksi yang cocok."
                onDelete={requestDeleteTransaction}
                onEdit={openEditTransaction}
              />
            </div>
          </div>
        )}

        {/* =====================================
            TARGET KEUANGAN
        ===================================== */}

        {page === 'Target Keuangan' && (
          <div className="content">
            <div className="page-intro">
              <div>
                <h2>Target keuangan</h2>
                <p>
                  Kelola beberapa tujuan dan progres tabunganmu.
                </p>
              </div>

              <button
                className="primary-btn"
                onClick={openAddGoal}
              >
                <Plus size={17} />
                Tambah target
              </button>
            </div>

            {goals.length === 0 ? (
              <div className="panel empty-state goal-empty">
                <div className="empty-icon">
                  <Target size={22} />
                </div>

                <strong>Belum ada target keuangan</strong>
                <p>
                  Buat target pertama untuk mulai merencanakan keuanganmu.
                </p>

                <button
                  className="primary-btn"
                  onClick={openAddGoal}
                >
                  <Plus size={17} />
                  Buat target
                </button>
              </div>
            ) : (
              <div className="goals-grid">
                {goals.map(goal => {
                  const progress = Math.min(
                    100,
                    Math.round(
                      goal.saved /
                        Math.max(goal.target, 1) *
                        100
                    )
                  )

                  return (
                    <div
                      className="panel goal-detail goal-card"
                      key={goal.id}
                    >
                      <div className="goal-card-top">
                        <div className="goal-icon large">
                          <Target size={23} />
                        </div>

                        <div className="goal-card-actions">
                          <button
                            className="icon-btn"
                            onClick={() => openEditGoal(goal)}
                            aria-label="Edit target"
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            className="icon-btn delete-icon-btn"
                            onClick={() =>
                              requestDeleteGoal(goal)
                            }
                            aria-label="Hapus target"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      <span className="eyebrow">
                        TARGET KEUANGAN
                      </span>

                      <h2>{goal.name}</h2>

                      <div className="goal-amount big">
                        {money(goal.saved)}
                        {' '}
                        <span>/ {money(goal.target)}</span>
                      </div>

                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${progress}%` }}
                        />
                      </div>

                      <div className="progress-meta">
                        <strong>{progress}% tercapai</strong>
                        <span>
                          Sisa{' '}
                          {money(
                            Math.max(
                              0,
                              goal.target - goal.saved
                            )
                          )}
                        </span>
                      </div>

                      {goal.deadline && (
                        <p className="goal-deadline">
                          <CalendarDays size={14} />
                          Target tanggal{' '}
                          {new Date(
                            `${goal.deadline}T00:00:00`
                          ).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })}
                        </p>
                      )}

                      <button
                        className="primary-btn goal-update-btn"
                        onClick={() => updateGoalSaved(goal)}
                        disabled={saving}
                      >
                        {saving
                          ? 'Menyimpan...'
                          : 'Perbarui tabungan'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* =====================================
            LAPORAN
        ===================================== */}

        {page === 'Laporan' && (
          <motion.div
            className="content"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="page-intro">
              <div>
                <h2>Laporan keuangan</h2>
                <p>
                  Analisis pemasukan, pengeluaran, dan arus kas.
                </p>
              </div>

              <button
                className="soft-btn"
                onClick={exportReportCSV}
                disabled={reportTransactions.length === 0}
              >
                <Download size={16} />
                Ekspor CSV
              </button>
            </div>

            <div className="panel report-filter-panel">
              <div>
                <strong>Periode laporan</strong>
                <p className="muted-text">
                  Pilih bulan yang ingin dianalisis.
                </p>
              </div>

              <input
                type="month"
                value={reportMonth}
                onChange={e =>
                  setReportMonth(e.target.value)
                }
                max={getLocalDate().slice(0, 7)}
                aria-label="Pilih bulan laporan"
              />
            </div>

            <div className="report-period-heading">
              <div>
                <span className="eyebrow">
                  RINGKASAN PERIODE
                </span>

                <h3>
                  {new Date(
                    `${reportMonth}-01T00:00:00`
                  ).toLocaleDateString('id-ID', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </h3>
              </div>

              <span className="period-pill">
                {reportTransactions.length} transaksi
              </span>
            </div>

            <section className="stats-grid">
              <StatCard
                title="Total pemasukan"
                value={money(reportIncome)}
                icon={<TrendingUp size={18} />}
                tone="green"
                note="Pada periode terpilih"
              />

              <StatCard
                title="Total pengeluaran"
                value={money(reportExpense)}
                icon={<ArrowUpRight size={18} />}
                tone="red"
                note="Pada periode terpilih"
              />

              <StatCard
                title="Selisih bersih"
                value={money(reportNet)}
                icon={<Wallet size={18} />}
                tone="blue"
                note="Pemasukan dikurangi pengeluaran"
              />
            </section>

            <section className="dashboard-grid">
              <div className="panel chart-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Tren arus kas</h3>
                    <p>Perbandingan 6 bulan terakhir</p>
                  </div>

                  <span className="subtle-pill">
                    6 bulan
                  </span>
                </div>

                <div className="chart-legend">
                  <span>
                    <i className="dot green-dot" />
                    Pemasukan
                  </span>

                  <span>
                    <i className="dot red-dot" />
                    Pengeluaran
                  </span>
                </div>

                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={monthlyTrend}
                      margin={{
                        top: 8,
                        right: 8,
                        left: -18,
                        bottom: 0,
                      }}
                    >
                      <defs>
                        <linearGradient
                          id="reportIncomeFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#20b77a"
                            stopOpacity={0.2}
                          />
                          <stop
                            offset="95%"
                            stopColor="#20b77a"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>

                      <CartesianGrid
                        stroke="#edf0f5"
                        vertical={false}
                      />

                      <XAxis
                        dataKey="month"
                        tickLine={false}
                        axisLine={false}
                        tick={{
                          fill: '#9299a8',
                          fontSize: 11,
                        }}
                      />

                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={{
                          fill: '#9299a8',
                          fontSize: 10,
                        }}
                        tickFormatter={v =>
                          v >= 1000000
                            ? `${v / 1000000}jt`
                            : v >= 1000
                              ? `${v / 1000}k`
                              : String(v)
                        }
                      />

                      <Tooltip
                        formatter={v => money(Number(v))}
                      />

                      <Area
                        type="monotone"
                        dataKey="income"
                        name="Pemasukan"
                        stroke="#20b77a"
                        strokeWidth={2.5}
                        fill="url(#reportIncomeFill)"
                      />

                      <Area
                        type="monotone"
                        dataKey="expense"
                        name="Pengeluaran"
                        stroke="#e17d83"
                        strokeWidth={2.5}
                        fill="transparent"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="panel report-summary">
                <div className="panel-heading">
                  <div>
                    <h3>Analisis pengeluaran</h3>
                    <p>
                      Pengeluaran berdasarkan kategori
                    </p>
                  </div>

                  <div className="goal-icon">
                    <ChartNoAxesCombined size={19} />
                  </div>
                </div>

                {expenseCategories.length > 0 ? (
                  <>
                    <div className="report-highlight">
                      <span>
                        Kategori pengeluaran terbesar
                      </span>

                      <strong>
                        {highestExpenseCategory.name}
                      </strong>

                      <b>
                        {money(highestExpenseCategory.amount)}
                      </b>
                    </div>

                    <div className="category-report-list">
                      {expenseCategories.map(category => {
                        const percentage =
                          reportExpense > 0
                            ? Math.round(
                                category.amount /
                                  reportExpense *
                                  100
                              )
                            : 0

                        return (
                          <div
                            className="category-report-item"
                            key={category.name}
                          >
                            <div className="category-report-top">
                              <strong>
                                {category.name}
                              </strong>
                              <span>{percentage}%</span>
                            </div>

                            <div className="progress-track">
                              <div
                                className="progress-fill"
                                style={{
                                  width: `${percentage}%`,
                                }}
                              />
                            </div>

                            <div className="category-report-bottom">
                              <span>
                                {money(category.amount)}
                              </span>
                              <small>
                                {category.count} transaksi
                              </small>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </>
                ) : (
                  <div className="empty-state">
                    <strong>Belum ada pengeluaran</strong>
                    <p>
                      Data kategori akan muncul setelah kamu mencatat pengeluaran.
                    </p>
                  </div>
                )}
              </div>
            </section>

            <div className="panel report-summary">
              <div className="panel-heading">
                <div>
                  <h3>Detail laporan</h3>
                  <p>
                    Daftar transaksi pada periode terpilih.
                  </p>
                </div>

                <span className="subtle-pill">
                  {reportTransactions.length} data
                </span>
              </div>

              {reportTransactions.length > 0 ? (
                <>
                  <div className="report-detail-totals">
                    <div>
                      <span>Pemasukan</span>
                      <strong className="amount-income">
                        {money(reportIncome)}
                      </strong>
                    </div>

                    <div>
                      <span>Pengeluaran</span>
                      <strong className="amount-expense">
                        {money(reportExpense)}
                      </strong>
                    </div>

                    <div>
                      <span>Saldo bersih</span>
                      <strong>{money(reportNet)}</strong>
                    </div>
                  </div>

                  <TransactionList
                    items={reportTransactions}
                    onDelete={requestDeleteTransaction}
                    onEdit={openEditTransaction}
                  />
                </>
              ) : (
                <div className="empty-state">
                  <div className="empty-icon">
                    <ReceiptText size={22} />
                  </div>

                  <strong>
                    Belum ada transaksi pada periode ini
                  </strong>

                  <p>
                    Silakan pilih bulan lain atau tambahkan transaksi baru.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* =====================================
            PENGATURAN
        ===================================== */}

        {page === 'Pengaturan' && (
          <div className="content">
            <div className="page-intro">
              <div>
                <h2>Pengaturan</h2>
                <p>
                  Preferensi dan pengelolaan data aplikasi.
                </p>
              </div>
            </div>

            <div className="panel settings-panel">
              <div className="setting-row">
                <div className="setting-icon">
                  <Building2 size={18} />
                </div>

                <div>
                  <strong>Workspace aktif</strong>
                  <p>
                    {space === 'personal'
                      ? 'Personal Finance'
                      : 'Business Finance'}
                  </p>
                </div>

                <button
                  className="soft-btn"
                  onClick={() =>
                    setSpace(
                      space === 'personal'
                        ? 'business'
                        : 'personal'
                    )
                  }
                >
                  Ganti
                </button>
              </div>

              <div className="setting-row">
                <div className="setting-icon">
                  <Download size={18} />
                </div>

                <div>
                  <strong>Backup data</strong>
                  <p>
                    Unduh transaksi dan seluruh target sebagai file JSON.
                  </p>
                </div>

                <button
                  className="soft-btn"
                  onClick={exportData}
                >
                  Ekspor
                </button>
              </div>

              <div className="setting-row">
                <div className="setting-icon">
                  <CreditCard size={18} />
                </div>

                <div>
                  <strong>Status penyimpanan</strong>
                  <p>
                    Data tersimpan dan disinkronkan melalui Supabase Cloud.
                  </p>
                </div>

                <span className="status-tag">
                  Cloud aktif
                </span>
              </div>

              <div className="setting-row">
                <div className="setting-icon">
                  <Sparkles size={18} />
                </div>

                <div>
                  <strong>Integrasi Supabase</strong>
                  <p>
                    Database terhubung dengan akun yang sedang login.
                  </p>
                </div>

                <span className="status-tag">
                  Terhubung
                </span>
              </div>

              <div className="setting-row">
                <div className="setting-icon">
                  <SlidersHorizontal size={18} />
                </div>

                <div>
                  <strong>Akun aktif</strong>
                  <p>
                    {user.email || 'Email tidak tersedia'}
                  </p>
                </div>

                <span className="status-tag">
                  Aktif
                </span>
              </div>

              <div className="setting-row">
                <div className="setting-icon">
                  <LogOut size={18} />
                </div>

                <div>
                  <strong>Keluar dari akun</strong>
                  <p>
                    Keluar dari sesi akun DT COMMAND CENTER di perangkat ini.
                  </p>
                </div>

                <button
                  className="soft-btn"
                  onClick={handleLogout}
                  disabled={loggingOut}
                >
                  {loggingOut ? 'Keluar...' : 'Logout'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* =====================================
          MODAL TRANSAKSI
      ===================================== */}

      {showForm && (
        <div
          className="modal-backdrop"
          onClick={closeTransactionForm}
        >
          <div
            className="modal"
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <span className="eyebrow">
                  CATAT KEUANGAN
                </span>

                <h2>
                  {editingTransactionId
                    ? 'Edit transaksi'
                    : 'Tambah transaksi'}
                </h2>
              </div>

              <button
                className="icon-btn"
                onClick={closeTransactionForm}
                aria-label="Tutup"
                disabled={saving}
              >
                <X size={19} />
              </button>
            </div>

            <div className="type-switch">
              <button
                className={
                  form.type === 'income'
                    ? 'selected income-selected'
                    : ''
                }
                onClick={() =>
                  setForm({
                    ...form,
                    type: 'income',
                  })
                }
              >
                Pemasukan
              </button>

              <button
                className={
                  form.type === 'expense'
                    ? 'selected expense-selected'
                    : ''
                }
                onClick={() =>
                  setForm({
                    ...form,
                    type: 'expense',
                  })
                }
              >
                Pengeluaran
              </button>
            </div>

            <label>
              Nama transaksi
              <input
                value={form.title}
                onChange={e =>
                  setForm({
                    ...form,
                    title: e.target.value,
                  })
                }
                placeholder="Contoh: Penjualan kartu NFC"
              />
            </label>

            <label>
              Nominal (Rp)
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                value={form.amount}
                onChange={e =>
                  setForm({
                    ...form,
                    amount: formatAmountInput(e.target.value),
                  })
                }
                placeholder="Contoh: 250.000"
              />
            </label>

            <div className="form-row">
              <label>
                Kategori
                <select
                  value={form.category}
                  onChange={e =>
                    setForm({
                      ...form,
                      category: e.target.value,
                    })
                  }
                >
                  <option>Penjualan</option>
                  <option>Komisi</option>
                  <option>Jasa</option>
                  <option>Operasional</option>
                  <option>Makan & minum</option>
                  <option>Transportasi</option>
                  <option>Lainnya</option>
                </select>
              </label>

              <label>
                Sumber
                <select
                  value={form.source}
                  onChange={e =>
                    setForm({
                      ...form,
                      source: e.target.value,
                    })
                  }
                >
                  <option>DT NFC ID</option>
                  <option>Properti</option>
                  <option>Jasa Digital</option>
                  <option>Pribadi</option>
                  <option>Lainnya</option>
                </select>
              </label>
            </div>

            <label>
              Tanggal
              <input
                type="date"
                value={form.date}
                onChange={e =>
                  setForm({
                    ...form,
                    date: e.target.value,
                  })
                }
              />
            </label>

            <button
              className="primary-btn submit-btn"
              onClick={addTransaction}
              disabled={saving}
            >
              {saving
                ? 'Menyimpan...'
                : editingTransactionId
                  ? 'Simpan perubahan'
                  : 'Simpan transaksi'}
            </button>

            <p className="modal-note">
              Data tersimpan di Supabase Cloud dan terhubung dengan akunmu.
            </p>
          </div>
        </div>
      )}

      {/* =====================================
          MODAL TARGET
      ===================================== */}

      {showGoalForm && (
        <div
          className="modal-backdrop"
          onClick={closeGoalForm}
        >
          <div
            className="modal"
            onClick={e => e.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <span className="eyebrow">
                  PERENCANAAN KEUANGAN
                </span>

                <h2>
                  {editingGoalId
                    ? 'Edit target'
                    : 'Tambah target baru'}
                </h2>
              </div>

              <button
                className="icon-btn"
                onClick={closeGoalForm}
                aria-label="Tutup"
                disabled={saving}
              >
                <X size={19} />
              </button>
            </div>

            <label>
              Nama target
              <input
                value={goalForm.name}
                onChange={e =>
                  setGoalForm({
                    ...goalForm,
                    name: e.target.value,
                  })
                }
                placeholder="Contoh: Dana komputer"
              />
            </label>

            <label>
              Nominal target (Rp)
              <input
                type="text"
                inputMode="numeric"
                value={goalForm.target}
                onChange={e =>
                  setGoalForm({
                    ...goalForm,
                    target: formatAmountInput(e.target.value),
                  })
                }
                placeholder="Contoh: 8.000.000"
              />
            </label>

            <label>
              Tabungan saat ini (Rp)
              <input
                type="text"
                inputMode="numeric"
                value={goalForm.saved}
                onChange={e =>
                  setGoalForm({
                    ...goalForm,
                    saved: formatAmountInput(e.target.value),
                  })
                }
                placeholder="Contoh: 500.000"
              />
            </label>

            <label>
              Deadline (opsional)
              <input
                type="date"
                value={goalForm.deadline}
                onChange={e =>
                  setGoalForm({
                    ...goalForm,
                    deadline: e.target.value,
                  })
                }
              />
            </label>

            <button
              className="primary-btn submit-btn"
              onClick={addOrUpdateGoal}
              disabled={saving}
            >
              {saving
                ? 'Menyimpan...'
                : editingGoalId
                  ? 'Simpan perubahan'
                  : 'Simpan target'}
            </button>

            <p className="modal-note">
              Tabungan awal dapat diisi nol jika belum ada dana terkumpul.
            </p>
          </div>
        </div>
      )}

      {/* =====================================
          KONFIRMASI HAPUS
      ===================================== */}

      {deleteRequest && (
        <div
          className="modal-backdrop confirm-backdrop"
          onClick={() =>
            !saving && setDeleteRequest(null)
          }
        >
          <div
            className="modal confirm-modal"
            onClick={e => e.stopPropagation()}
          >
            <div className="confirm-icon">
              <AlertTriangle size={25} />
            </div>

            <div className="confirm-content">
              <span className="eyebrow">
                VERIFIKASI PENGHAPUSAN
              </span>

              <h2>Yakin ingin menghapus?</h2>

              <p>
                {deleteRequest.type === 'transaction'
                  ? 'Transaksi ini akan dihapus secara permanen dari database.'
                  : 'Target ini akan dihapus secara permanen dari database.'}
              </p>

              <div className="delete-preview">
                <strong>{deleteRequest.title}</strong>
                <span>{deleteRequest.detail}</span>
              </div>

              <div className="confirm-actions">
                <button
                  className="soft-btn cancel-delete-btn"
                  onClick={() => setDeleteRequest(null)}
                  disabled={saving}
                >
                  Batal
                </button>

                <button
                  className="delete-confirm-btn"
                  onClick={confirmDelete}
                  disabled={saving}
                >
                  <Trash2 size={15} />
                  {saving ? 'Menghapus...' : 'Ya, hapus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// =========================================
// STAT CARD
// =========================================

function StatCard({
  title,
  value,
  icon,
  tone,
  note,
}: {
  title: string
  value: string
  icon: ReactNode
  tone: string
  note?: string
}) {
  return (
    <div className="panel stat-card">
      <div className={`stat-icon ${tone}`}>
        {icon}
      </div>

      <span>{title}</span>
      <strong>{value}</strong>

      <small>
        {note ?? 'Berdasarkan data tercatat'}
      </small>
    </div>
  )
}

// =========================================
// TRANSACTION LIST
// =========================================

function TransactionList({
  items,
  emptyText = 'Belum ada transaksi. Tambahkan transaksi pertamamu.',
  onDelete,
  onEdit,
}: {
  items: FinanceTransaction[]
  emptyText?: string
  onDelete: (transaction: FinanceTransaction) => void
  onEdit: (transaction: FinanceTransaction) => void
}) {
  if (!items.length) {
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <ReceiptText size={22} />
        </div>

        <strong>Belum ada aktivitas</strong>
        <p>{emptyText}</p>
      </div>
    )
  }

  return (
    <div className="transaction-list">
      {items.map(t => (
        <div
          className="transaction-row"
          key={t.id}
        >
          <div className={`transaction-symbol ${t.type}`}>
            {t.type === 'income'
              ? <ArrowDownLeft size={18} />
              : <ArrowUpRight size={18} />}
          </div>

          <div className="transaction-info">
            <strong>{t.title}</strong>

            <span>
              {t.category} · {t.source} ·{' '}
              {new Date(
                `${t.date}T00:00:00`
              ).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
              })}
            </span>
          </div>

          <strong
            className={
              t.type === 'income'
                ? 'amount-income'
                : 'amount-expense'
            }
          >
            {t.type === 'income' ? '+' : '−'}
            {money(t.amount)}
          </strong>

          <button
            className="icon-btn"
            onClick={() => onEdit(t)}
            aria-label={`Edit transaksi ${t.title}`}
            title="Edit transaksi"
          >
            <Pencil size={15} />
          </button>

          <button
            className="icon-btn transaction-delete-btn"
            onClick={() => onDelete(t)}
            aria-label={`Hapus transaksi ${t.title}`}
            title="Hapus transaksi"
          >
            <Trash2 size={15} />
          </button>
        </div>
      ))}
    </div>
  )
}