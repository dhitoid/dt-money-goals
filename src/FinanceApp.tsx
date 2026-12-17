import { useMemo, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowDownLeft, ArrowUpRight, BriefcaseBusiness, ChartNoAxesCombined,
  ChevronDown, CircleHelp, Download, LayoutDashboard, Menu, Plus,
  Search, Settings, Target, Wallet, X, Laptop, Building2, CreditCard,
  TrendingUp, ReceiptText, CalendarDays, Sparkles, SlidersHorizontal,
  Trash2, AlertTriangle, Pencil
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'
import type { FinanceTransaction, Goal, SpaceType, TransactionType } from './types'
import {
  loadGoals, loadTransactions, saveGoals, saveTransactions
} from './storage'

const money = (n: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0
}).format(n)

const formatAmountInput = (value: string) => {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  return new Intl.NumberFormat('id-ID').format(Number(digits))
}

const parseAmount = (value: string) => Number(value.replace(/\D/g, ''))

const initialChart = [
  { day: 'Sen', income: 0, expense: 0 },
  { day: 'Sel', income: 0, expense: 0 },
  { day: 'Rab', income: 0, expense: 0 },
  { day: 'Kam', income: 0, expense: 0 },
  { day: 'Jum', income: 0, expense: 0 },
  { day: 'Sab', income: 0, expense: 0 },
  { day: 'Min', income: 0, expense: 0 },
]

type Page = 'Overview' | 'Transaksi' | 'Target Keuangan' | 'Laporan' | 'Pengaturan'

type DeleteRequest =
  | { type: 'transaction'; id: string; title: string; detail: string }
  | { type: 'goal'; id: string; title: string; detail: string }
  | null

const emptyGoalForm = {
  name: '',
  target: '',
  saved: '',
  deadline: '',
}

export default function FinanceApp() {
  const [page, setPage] = useState<Page>('Overview')
  const [space, setSpace] = useState<SpaceType>('personal')
  const [menuOpen, setMenuOpen] = useState(false)

  const [showForm, setShowForm] = useState(false)
  const [showGoalForm, setShowGoalForm] = useState(false)
  const [deleteRequest, setDeleteRequest] = useState<DeleteRequest>(null)

  const [transactions, setTransactions] = useState<FinanceTransaction[]>(loadTransactions)
  const [goals, setGoals] = useState<Goal[]>(loadGoals)

  const [query, setQuery] = useState('')
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null)

  const [form, setForm] = useState({
    title: '',
    amount: '',
    type: 'income' as TransactionType,
    category: 'Penjualan',
    source: 'DT NFC ID',
    date: new Date().toISOString().slice(0, 10),
  })

  const [goalForm, setGoalForm] = useState(emptyGoalForm)

  const visible = useMemo(
    () => transactions.filter(t => t.space === space),
    [transactions, space]
  )

  const income = visible
    .filter(t => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0)

  const expense = visible
    .filter(t => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0)

  const net = income - expense

  const filtered = visible.filter(t =>
    `${t.title} ${t.category} ${t.source}`
      .toLowerCase()
      .includes(query.toLowerCase())
  )

  const chartData = initialChart.map((d, i) => {
    const day = new Date()
    day.setDate(day.getDate() - (6 - i))
    const dateKey = day.toISOString().slice(0, 10)

    return {
      ...d,
      income: visible
        .filter(t => t.type === 'income' && t.date === dateKey)
        .reduce((s, t) => s + t.amount, 0),
      expense: visible
        .filter(t => t.type === 'expense' && t.date === dateKey)
        .reduce((s, t) => s + t.amount, 0),
    }
  })

  function addTransaction() {
    const amount = parseAmount(form.amount)

    if (!form.title.trim() || !Number.isFinite(amount) || amount <= 0) {
      window.alert('Lengkapi nama transaksi dan nominal dengan benar.')
      return
    }

    const item: FinanceTransaction = {
      id: crypto.randomUUID(),
      title: form.title.trim(),
      amount,
      type: form.type,
      category: form.category,
      source: form.source,
      date: form.date,
      space,
    }

    const next = [item, ...transactions]
    setTransactions(next)
    saveTransactions(next)

    setForm({
      title: '',
      amount: '',
      type: 'income',
      category: 'Penjualan',
      source: space === 'business' ? 'DT NFC ID' : 'Pribadi',
      date: new Date().toISOString().slice(0, 10),
    })

    setShowForm(false)
  }

  function addOrUpdateGoal() {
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

    if (editingGoalId) {
      const next = goals.map(goal =>
        goal.id === editingGoalId
          ? {
              ...goal,
              name: goalForm.name.trim(),
              target,
              saved,
              deadline: goalForm.deadline,
            }
          : goal
      )

      setGoals(next)
      saveGoals(next)
    } else {
      const newGoal: Goal = {
        id: crypto.randomUUID(),
        name: goalForm.name.trim(),
        target,
        saved,
        deadline: goalForm.deadline,
      }

      const next = [...goals, newGoal]
      setGoals(next)
      saveGoals(next)
    }

    closeGoalForm()
  }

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
    setShowGoalForm(false)
    setEditingGoalId(null)
    setGoalForm(emptyGoalForm)
  }

  function updateGoalSaved(goal: Goal) {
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

    const next = goals.map(item =>
      item.id === goal.id ? { ...item, saved: amount } : item
    )

    setGoals(next)
    saveGoals(next)
  }

  function requestDeleteTransaction(transaction: FinanceTransaction) {
    setDeleteRequest({
      type: 'transaction',
      id: transaction.id,
      title: transaction.title,
      detail: `${transaction.type === 'income' ? 'Pemasukan' : 'Pengeluaran'} · ${money(transaction.amount)}`,
    })
  }

  function requestDeleteGoal(goal: Goal) {
    setDeleteRequest({
      type: 'goal',
      id: goal.id,
      title: goal.name,
      detail: `Target ${money(goal.target)} · Tabungan ${money(goal.saved)}`,
    })
  }

  function confirmDelete() {
    if (!deleteRequest) return

    if (deleteRequest.type === 'transaction') {
      const next = transactions.filter(
        item => item.id !== deleteRequest.id
      )

      setTransactions(next)
      saveTransactions(next)
    }

    if (deleteRequest.type === 'goal') {
      const next = goals.filter(
        item => item.id !== deleteRequest.id
      )

      setGoals(next)
      saveGoals(next)
    }

    setDeleteRequest(null)
  }

  function exportData() {
    const data = {
      exportedAt: new Date().toISOString(),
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
    a.download = 'dt-money-goals-backup.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const nav: { label: Page; icon: typeof LayoutDashboard }[] = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Transaksi', icon: ReceiptText },
    { label: 'Target Keuangan', icon: Target },
    { label: 'Laporan', icon: ChartNoAxesCombined },
    { label: 'Pengaturan', icon: Settings },
  ]

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">D</div>
          <div><strong>DT MONEY</strong><span>GOALS</span></div>
          <button className="icon-btn sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Tutup menu">
            <X size={18}/>
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <button
          className="workspace-switch"
          onClick={() => setSpace(space === 'personal' ? 'business' : 'personal')}
        >
          <span className="workspace-icon">
            {space === 'personal' ? <Wallet size={17}/> : <BriefcaseBusiness size={17}/>}
          </span>
          <span className="workspace-copy">
            <strong>{space === 'personal' ? 'Personal Finance' : 'Business Finance'}</strong>
            <small>{space === 'personal' ? 'Keuangan pribadi' : 'Keuangan bisnis'}</small>
          </span>
          <ChevronDown size={16} className="muted"/>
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
              <Icon size={18}/>
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><CircleHelp size={17}/></div>
            <strong>Butuh bantuan?</strong>
            <p>Kelola keuangan lebih terarah dengan DT Money Goals.</p>
          </div>

          <div className="profile-row">
            <div className="avatar">D</div>
            <div><strong>Pengguna</strong><small>Mode prototipe lokal</small></div>
            <SlidersHorizontal size={16} className="muted"/>
          </div>
        </div>
      </aside>

      {menuOpen && (
        <button className="scrim" onClick={() => setMenuOpen(false)} aria-label="Tutup navigasi"/>
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn mobile-menu" onClick={() => setMenuOpen(true)} aria-label="Buka menu">
              <Menu size={20}/>
            </button>
            <div>
              <div className="eyebrow">FINANCIAL WORKSPACE</div>
              <h1>{page === 'Overview' ? 'Overview' : page}</h1>
            </div>
          </div>

          <div className="top-actions">
            <div className="date-chip">
              <CalendarDays size={15}/>
              <span>{new Intl.DateTimeFormat('id-ID', {
                day: 'numeric', month: 'short', year: 'numeric'
              }).format(new Date())}</span>
            </div>
            <button className="primary-btn" onClick={() => setShowForm(true)}>
              <Plus size={17}/><span>Tambah transaksi</span>
            </button>
          </div>
        </header>

        {page === 'Overview' && (
          <motion.div className="content" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <div className="welcome-row">
              <div>
                <h2>Selamat datang kembali.</h2>
                <p>Berikut ringkasan kondisi keuanganmu.</p>
              </div>
              <span className="period-pill">7 hari terakhir</span>
            </div>

            <section className="stats-grid">
              <StatCard title="Total pemasukan" value={money(income)} icon={<ArrowDownLeft size={18}/>} tone="green" note="Akumulasi transaksi tercatat"/>
              <StatCard title="Total pengeluaran" value={money(expense)} icon={<ArrowUpRight size={18}/>} tone="red" note="Akumulasi transaksi tercatat"/>
              <StatCard title="Selisih bersih" value={money(net)} icon={<Wallet size={18}/>} tone="blue" note="Pemasukan dikurangi pengeluaran"/>
            </section>

            <section className="dashboard-grid">
              <div className="panel chart-panel">
                <div className="panel-heading">
                  <div><h3>Arus kas</h3><p>Pergerakan pemasukan dan pengeluaran</p></div>
                  <span className="subtle-pill">7 hari</span>
                </div>
                <div className="chart-legend">
                  <span><i className="dot green-dot"/>Pemasukan</span>
                  <span><i className="dot red-dot"/>Pengeluaran</span>
                </div>
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <defs>
                        <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#20b77a" stopOpacity={0.18}/>
                          <stop offset="95%" stopColor="#20b77a" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#edf0f5" vertical={false}/>
                      <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#9299a8', fontSize: 11 }}/>
                      <YAxis tickLine={false} axisLine={false} tick={{ fill: '#9299a8', fontSize: 10 }} tickFormatter={v => v >= 1000000 ? `${v/1000000}jt` : v >= 1000 ? `${v/1000}k` : `${v}`}/>
                      <Tooltip formatter={v => money(Number(v))}/>
                      <Area type="monotone" dataKey="income" name="Pemasukan" stroke="#20b77a" strokeWidth={2.5} fill="url(#incomeFill)"/>
                      <Area type="monotone" dataKey="expense" name="Pengeluaran" stroke="#e17d83" strokeWidth={2.5} fill="transparent"/>
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="panel goal-panel">
                <div className="panel-heading">
                  <div><h3>Target keuangan</h3><p>Tujuan yang sedang dikejar</p></div>
                  <div className="goal-icon"><Laptop size={19}/></div>
                </div>

                {goals.length > 0 ? (
                  <>
                    <div className="goal-name">{goals[0].name}</div>
                    <div className="goal-amount">
                      {money(goals[0].saved)} <span>/ {money(goals[0].target)}</span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{
                        width: `${Math.min(100, Math.round(goals[0].saved / Math.max(goals[0].target, 1) * 100))}%`
                      }}/>
                    </div>
                    <div className="progress-meta">
                      <strong>{Math.min(100, Math.round(goals[0].saved / Math.max(goals[0].target, 1) * 100))}% tercapai</strong>
                      <span>Sisa {money(Math.max(0, goals[0].target - goals[0].saved))}</span>
                    </div>
                    <button className="soft-btn full-btn" onClick={() => updateGoalSaved(goals[0])}>
                      Perbarui tabungan
                    </button>
                  </>
                ) : (
                  <div className="empty-state">
                    <strong>Belum ada target</strong>
                    <p>Tambahkan target keuangan pertamamu.</p>
                  </div>
                )}

                <button className="text-btn" onClick={() => setPage('Target Keuangan')}>
                  Lihat semua target
                </button>
              </div>
            </section>

            <section className="panel transactions-panel">
              <div className="panel-heading">
                <div><h3>Transaksi terbaru</h3><p>Aktivitas keuangan di workspace ini</p></div>
                <button className="text-btn" onClick={() => setPage('Transaksi')}>Lihat semua</button>
              </div>
              <TransactionList
                items={visible.slice(0, 5)}
                onDelete={requestDeleteTransaction}
              />
            </section>
          </motion.div>
        )}

        {page === 'Transaksi' && (
          <div className="content">
            <div className="page-intro">
              <div><h2>Semua transaksi</h2><p>Catat setiap pemasukan dan pengeluaran.</p></div>
              <button className="primary-btn" onClick={() => setShowForm(true)}>
                <Plus size={17}/> Tambah
              </button>
            </div>

            <div className="search-box">
              <Search size={17}/>
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari transaksi, kategori, atau sumber..."/>
            </div>

            <div className="panel transactions-panel">
              <TransactionList
                items={filtered}
                emptyText="Belum ada transaksi yang cocok."
                onDelete={requestDeleteTransaction}
              />
            </div>
          </div>
        )}

        {page === 'Target Keuangan' && (
          <div className="content">
            <div className="page-intro">
              <div>
                <h2>Target keuangan</h2>
                <p>Kelola beberapa tujuan dan progres tabunganmu.</p>
              </div>
              <button className="primary-btn" onClick={openAddGoal}>
                <Plus size={17}/> Tambah target
              </button>
            </div>

            {goals.length === 0 ? (
              <div className="panel empty-state goal-empty">
                <div className="empty-icon"><Target size={22}/></div>
                <strong>Belum ada target keuangan</strong>
                <p>Buat target pertama untuk mulai merencanakan keuanganmu.</p>
                <button className="primary-btn" onClick={openAddGoal}>
                  <Plus size={17}/> Buat target
                </button>
              </div>
            ) : (
              <div className="goals-grid">
                {goals.map(goal => {
                  const progress = Math.min(
                    100,
                    Math.round(goal.saved / Math.max(goal.target, 1) * 100)
                  )

                  return (
                    <div className="panel goal-detail goal-card" key={goal.id}>
                      <div className="goal-card-top">
                        <div className="goal-icon large"><Target size={23}/></div>
                        <div className="goal-card-actions">
                          <button className="icon-btn" onClick={() => openEditGoal(goal)} aria-label="Edit target">
                            <Pencil size={16}/>
                          </button>
                          <button className="icon-btn delete-icon-btn" onClick={() => requestDeleteGoal(goal)} aria-label="Hapus target">
                            <Trash2 size={16}/>
                          </button>
                        </div>
                      </div>

                      <span className="eyebrow">TARGET KEUANGAN</span>
                      <h2>{goal.name}</h2>

                      <div className="goal-amount big">
                        {money(goal.saved)} <span>/ {money(goal.target)}</span>
                      </div>

                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${progress}%` }}/>
                      </div>

                      <div className="progress-meta">
                        <strong>{progress}% tercapai</strong>
                        <span>Sisa {money(Math.max(0, goal.target - goal.saved))}</span>
                      </div>

                      {goal.deadline && (
                        <p className="goal-deadline">
                          <CalendarDays size={14}/>
                          Target tanggal {new Date(`${goal.deadline}T00:00:00`).toLocaleDateString('id-ID', {
                            day: 'numeric', month: 'long', year: 'numeric'
                          })}
                        </p>
                      )}

                      <button className="primary-btn goal-update-btn" onClick={() => updateGoalSaved(goal)}>
                        Perbarui tabungan
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {page === 'Laporan' && (
          <div className="content">
            <div className="page-intro">
              <div><h2>Laporan keuangan</h2><p>Ringkasan berdasarkan transaksi yang sudah dicatat.</p></div>
            </div>
            <section className="stats-grid">
              <StatCard title="Pemasukan" value={money(income)} icon={<TrendingUp size={18}/>} tone="green"/>
              <StatCard title="Pengeluaran" value={money(expense)} icon={<ArrowUpRight size={18}/>} tone="red"/>
              <StatCard title="Selisih bersih" value={money(net)} icon={<Wallet size={18}/>} tone="blue"/>
            </section>
            <div className="panel report-summary">
              <h3>Ringkasan workspace</h3>
              <p className="muted-text">
                Total {visible.length} transaksi tercatat pada {space === 'personal' ? 'Personal Finance' : 'Business Finance'}.
              </p>
            </div>
          </div>
        )}

        {page === 'Pengaturan' && (
          <div className="content">
            <div className="page-intro">
              <div><h2>Pengaturan</h2><p>Preferensi dan pengelolaan data aplikasi.</p></div>
            </div>
            <div className="panel settings-panel">
              <div className="setting-row">
                <div className="setting-icon"><Building2 size={18}/></div>
                <div><strong>Workspace aktif</strong><p>{space === 'personal' ? 'Personal Finance' : 'Business Finance'}</p></div>
                <button className="soft-btn" onClick={() => setSpace(space === 'personal' ? 'business' : 'personal')}>Ganti</button>
              </div>
              <div className="setting-row">
                <div className="setting-icon"><Download size={18}/></div>
                <div><strong>Backup data</strong><p>Unduh transaksi dan seluruh target sebagai file JSON.</p></div>
                <button className="soft-btn" onClick={exportData}>Ekspor</button>
              </div>
              <div className="setting-row">
                <div className="setting-icon"><CreditCard size={18}/></div>
                <div><strong>Status penyimpanan</strong><p>Data tersimpan di browser perangkat ini.</p></div>
                <span className="status-tag">Lokal</span>
              </div>
              <div className="setting-row">
                <div className="setting-icon"><Sparkles size={18}/></div>
                <div><strong>Integrasi Supabase</strong><p>Akan diaktifkan pada tahap berikutnya.</p></div>
                <span className="status-tag pending">Segera</span>
              </div>
            </div>
          </div>
        )}
      </main>

      {showForm && (
        <div className="modal-backdrop" onClick={() => setShowForm(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <div><span className="eyebrow">CATAT KEUANGAN</span><h2>Tambah transaksi</h2></div>
              <button className="icon-btn" onClick={() => setShowForm(false)} aria-label="Tutup"><X size={19}/></button>
            </div>

            <div className="type-switch">
              <button className={form.type === 'income' ? 'selected income-selected' : ''} onClick={() => setForm({ ...form, type: 'income' })}>Pemasukan</button>
              <button className={form.type === 'expense' ? 'selected expense-selected' : ''} onClick={() => setForm({ ...form, type: 'expense' })}>Pengeluaran</button>
            </div>

            <label>Nama transaksi
              <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Contoh: Penjualan kartu NFC"/>
            </label>

            <label>Nominal (Rp)
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                value={form.amount}
                onChange={e => setForm({ ...form, amount: formatAmountInput(e.target.value) })}
                placeholder="Contoh: 250.000"
              />
            </label>

            <div className="form-row">
              <label>Kategori
                <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                  <option>Penjualan</option><option>Komisi</option><option>Jasa</option>
                  <option>Operasional</option><option>Makan & minum</option>
                  <option>Transportasi</option><option>Lainnya</option>
                </select>
              </label>
              <label>Sumber
                <select value={form.source} onChange={e => setForm({ ...form, source: e.target.value })}>
                  <option>DT NFC ID</option><option>Properti</option>
                  <option>Jasa Digital</option><option>Pribadi</option><option>Lainnya</option>
                </select>
              </label>
            </div>

            <label>Tanggal
              <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })}/>
            </label>

            <button className="primary-btn submit-btn" onClick={addTransaction}>Simpan transaksi</button>
            <p className="modal-note">Data disimpan di browser ini. Ekspor backup secara berkala.</p>
          </div>
        </div>
      )}

      {showGoalForm && (
        <div className="modal-backdrop" onClick={closeGoalForm}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <span className="eyebrow">PERENCANAAN KEUANGAN</span>
                <h2>{editingGoalId ? 'Edit target' : 'Tambah target baru'}</h2>
              </div>
              <button className="icon-btn" onClick={closeGoalForm} aria-label="Tutup"><X size={19}/></button>
            </div>

            <label>Nama target
              <input
                value={goalForm.name}
                onChange={e => setGoalForm({ ...goalForm, name: e.target.value })}
                placeholder="Contoh: Dana komputer"
              />
            </label>

            <label>Nominal target (Rp)
              <input
                type="text"
                inputMode="numeric"
                value={goalForm.target}
                onChange={e => setGoalForm({ ...goalForm, target: formatAmountInput(e.target.value) })}
                placeholder="Contoh: 8.000.000"
              />
            </label>

            <label>Tabungan saat ini (Rp)
              <input
                type="text"
                inputMode="numeric"
                value={goalForm.saved}
                onChange={e => setGoalForm({ ...goalForm, saved: formatAmountInput(e.target.value) })}
                placeholder="Contoh: 500.000"
              />
            </label>

            <label>Deadline (opsional)
              <input
                type="date"
                value={goalForm.deadline}
                onChange={e => setGoalForm({ ...goalForm, deadline: e.target.value })}
              />
            </label>

            <button className="primary-btn submit-btn" onClick={addOrUpdateGoal}>
              {editingGoalId ? 'Simpan perubahan' : 'Simpan target'}
            </button>
            <p className="modal-note">Tabungan awal dapat diisi nol jika belum ada dana terkumpul.</p>
          </div>
        </div>
      )}

      {deleteRequest && (
        <div className="modal-backdrop confirm-backdrop" onClick={() => setDeleteRequest(null)}>
          <div className="modal confirm-modal" onClick={e => e.stopPropagation()}>
            <div className="confirm-icon">
              <AlertTriangle size={25}/>
            </div>

            <div className="confirm-content">
              <span className="eyebrow">VERIFIKASI PENGHAPUSAN</span>
              <h2>Yakin ingin menghapus?</h2>
              <p>
                {deleteRequest.type === 'transaction'
                  ? 'Transaksi ini akan dihapus secara permanen dari catatan keuangan.'
                  : 'Target ini akan dihapus dari daftar target keuangan.'}
              </p>

              <div className="delete-preview">
                <strong>{deleteRequest.title}</strong>
                <span>{deleteRequest.detail}</span>
              </div>

              <div className="confirm-actions">
                <button className="soft-btn cancel-delete-btn" onClick={() => setDeleteRequest(null)}>
                  Batal
                </button>
                <button className="delete-confirm-btn" onClick={confirmDelete}>
                  <Trash2 size={15}/> Ya, hapus
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({
  title, value, icon, tone, note
}: {
  title: string
  value: string
  icon: ReactNode
  tone: string
  note?: string
}) {
  return (
    <div className="panel stat-card">
      <div className={`stat-icon ${tone}`}>{icon}</div>
      <span>{title}</span>
      <strong>{value}</strong>
      <small>{note ?? 'Berdasarkan data tercatat'}</small>
    </div>
  )
}

function TransactionList({
  items,
  emptyText = 'Belum ada transaksi. Tambahkan transaksi pertamamu.',
  onDelete,
}: {
  items: FinanceTransaction[]
  emptyText?: string
  onDelete: (transaction: FinanceTransaction) => void
}) {
  if (!items.length) {
    return (
      <div className="empty-state">
        <div className="empty-icon"><ReceiptText size={22}/></div>
        <strong>Belum ada aktivitas</strong>
        <p>{emptyText}</p>
      </div>
    )
  }

  return (
    <div className="transaction-list">
      {items.map(t => (
        <div className="transaction-row" key={t.id}>
          <div className={`transaction-symbol ${t.type}`}>
            {t.type === 'income' ? <ArrowDownLeft size={18}/> : <ArrowUpRight size={18}/>}
          </div>

          <div className="transaction-info">
            <strong>{t.title}</strong>
            <span>
              {t.category} · {t.source} · {new Date(`${t.date}T00:00:00`).toLocaleDateString('id-ID', {
                day: 'numeric', month: 'short'
              })}
            </span>
          </div>

          <strong className={t.type === 'income' ? 'amount-income' : 'amount-expense'}>
            {t.type === 'income' ? '+' : '−'}{money(t.amount)}
          </strong>

          <button
            className="icon-btn transaction-delete-btn"
            onClick={() => onDelete(t)}
            aria-label={`Hapus transaksi ${t.title}`}
            title="Hapus transaksi"
          >
            <Trash2 size={15}/>
          </button>
        </div>
      ))}
    </div>
  )
}