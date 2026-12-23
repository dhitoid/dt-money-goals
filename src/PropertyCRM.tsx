import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  ArrowLeft,
  Plus,
  Search,
  RefreshCw,
  Users,
  Phone,
  MapPin,
  CalendarDays,
  CalendarClock,
  MessageSquare,
  Pencil,
  Trash2,
  X,
  Save,
  LoaderCircle,
  ChevronDown,
  Bell,
  Columns3,
  List,
} from 'lucide-react'
import { supabase } from './lib/supabase'

type Status =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'survey'
  | 'negotiation'
  | 'won'
  | 'lost'

type Temperature = 'cold' | 'warm' | 'hot'

type Lead = {
  id: string
  owner_id: string
  name: string
  phone: string | null
  email: string | null
  temperature: Temperature
  status: Status
  score: number
  budget: number | null
  location: string | null
  property_type: string | null
  timeline: string | null
  payment_method: string | null
  decision_maker: string | null
  buying_intent: string | null
  source: string | null
  notes: string | null
  next_follow_up: string | null
  created_at: string
}

type Conversation = {
  id: string
  message: string
  direction: 'inbound' | 'outbound'
  channel: string
  created_at: string
}

type LeadForm = {
  name: string
  phone: string
  email: string
  temperature: Temperature
  status: Status
  score: number
  budget: string
  location: string
  property_type: string
  timeline: string
  payment_method: string
  decision_maker: string
  buying_intent: string
  source: string
  notes: string
  next_follow_up: string
}

const statuses: { value: Status; label: string }[] = [
  { value: 'new', label: 'Baru' },
  { value: 'contacted', label: 'Dihubungi' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'survey', label: 'Survey' },
  { value: 'negotiation', label: 'Negosiasi' },
  { value: 'won', label: 'Closing' },
  { value: 'lost', label: 'Lost' },
]

const leadSources = ['Ig', 'Tiktok', 'Meta', 'Facebook', 'Threads', 'Ot', 'Canvas'] as const

const emptyForm: LeadForm = {
  name: '',
  phone: '',
  email: '',
  temperature: 'cold',
  status: 'new',
  score: 0,
  budget: '',
  location: '',
  property_type: '',
  timeline: '',
  payment_method: '',
  decision_maker: '',
  buying_intent: '',
  source: 'Ig',
  notes: '',
  next_follow_up: '',
}

const propertyTypes = ['Rumah', 'Tanah', 'Ruko', 'Apartemen', 'Kavling', 'Villa', 'Gudang', 'Lainnya'] as const
const paymentMethods = ['Cash Keras', 'Cash Bertahap', 'KPR'] as const

function parseIDNumber(value: string | number | null | undefined) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  const digits = String(value ?? '').replace(/[^0-9]/g, '')
  return digits ? Number(digits) : 0
}

function formatIDInput(value: string | number | null | undefined) {
  const number = parseIDNumber(value)
  return number ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(number) : ''
}

const money = (value: number | null) =>
  value == null
    ? 'Belum ditentukan'
    : new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(value)

const statusLabel = (status: Status) =>
  statuses.find(item => item.value === status)?.label || status

function calculateLeadScore(lead: {
  budget: string | number | null
  location: string | null
  property_type: string | null
  timeline: string | null
  payment_method: string | null
  decision_maker: string | null
  buying_intent: string | null
}) {
  let score = 0

  if (parseIDNumber(lead.budget) > 0) score += 20
  if (lead.location?.trim()) score += 10
  if (lead.property_type?.trim()) score += 10

  const timeline = (lead.timeline || '').toLowerCase()

  if (
    /segera|0.?3 bulan|1.?3 bulan|1 bulan|2 bulan|3 bulan/.test(
      timeline,
    )
  ) {
    score += 20
  } else if (/3.?6 bulan|6 bulan/.test(timeline)) {
    score += 15
  } else if (/6.?12 bulan|12 bulan|1 tahun/.test(timeline)) {
    score += 10
  } else if (timeline.trim()) {
    score += 5
  }

  if (lead.payment_method?.trim()) score += 15
  if (lead.decision_maker?.trim()) score += 10
  if (lead.buying_intent?.trim()) score += 15

  return Math.min(score, 100)
}

function getTemperature(score: number, status: Status): Temperature {
  if (status === 'survey' || status === 'negotiation' || status === 'won') return 'hot'
  if (status === 'lost') return 'cold'
  return score >= 40 ? 'warm' : 'cold'
}

function normalizeIndonesianPhone(value: string | null | undefined) {
  const digits = String(value ?? '').replace(/\\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('62')) return '0' + digits.slice(2)
  if (digits.startsWith('0')) return digits
  if (digits.startsWith('8')) return '0' + digits
  return digits
}

function getWhatsAppUrl(phone: string | null) {
  if (!phone) return null

  let number = phone.replace(/\D/g, '')

  if (number.startsWith('0')) {
    number = '62' + number.slice(1)
  } else if (number.startsWith('8')) {
    number = '62' + number
  }

  if (number.length < 9 || number.length > 15) return null

  return `https://wa.me/${number}`
}

function formatDateTimeLocal(value: string | null) {
  if (!value) return ''

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  )

  return localDate.toISOString().slice(0, 16)
}

const VAPID_PUBLIC_KEY = 'BI6WAjpyawaGRWWuS51wpuqeEzkkQQcU52OkrUJaFCXSR9x2Lx_XqkURwOWPuIbGXVVtBxiWyFhx6Ru4-BEOgTQ'

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)

  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/')

  const rawData = window.atob(base64)

  return Uint8Array.from(
    [...rawData].map(char => char.charCodeAt(0)),
  )
}

export default function PropertyCRM({
  user,
  onBack,
}: {
  user: User
  onBack: () => void
}) {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Lead | null>(null)
  const [form, setForm] = useState<LeadForm>(emptyForm)
  const [selected, setSelected] = useState<Lead | null>(null)
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [message, setMessage] = useState('')
  const [savingMessage, setSavingMessage] = useState(false)
  const [pushLoading, setPushLoading] = useState(false)
  const [pushStatus, setPushStatus] = useState('')
  const [pushEnabled, setPushEnabled] = useState(false)
  const [reminderLead, setReminderLead] = useState<Lead | null>(null)
  const [reminderDate, setReminderDate] = useState('')
  const [savingReminder, setSavingReminder] = useState(false)

  const loadLeads = useCallback(async () => {
    setLoading(true)
    setError('')

    const { data, error } = await supabase
      .from('crm_leads')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })

    if (error) {
      setError(error.message)
      setLeads([])
    } else {
      setLeads((data || []) as Lead[])
    }

    setLoading(false)
  }, [user.id])

  useEffect(() => {
    void loadLeads()
  }, [loadLeads])

  // Pengingat lokal berjalan saat aplikasi/PWA sedang terbuka.
  useEffect(() => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return

    const checkReminders = async () => {
      const now = Date.now()

      for (const lead of leads) {
        if (!lead.next_follow_up) continue

        const reminderAt = new Date(lead.next_follow_up).getTime()
        if (!Number.isFinite(reminderAt) || reminderAt > now || now - reminderAt > 60_000) continue

        const key = `dt-crm-reminder-${lead.id}-${lead.next_follow_up}`
        if (localStorage.getItem(key)) continue

        try {
          const registration = await navigator.serviceWorker.ready
          await registration.showNotification('Pengingat Follow-up Prospek', {
            body: `Waktunya follow-up ${lead.name}. Sumber: ${lead.source || 'Belum diisi'}.`,
            icon: '/icons/pwa-192x192.png',
            tag: key,
            data: { url: '/' },
          })

          // Reset jadwal setelah notifikasi berhasil ditampilkan.
          const { error: resetError } = await supabase
            .from('crm_leads')
            .update({ next_follow_up: null })
            .eq('id', lead.id)
            .eq('owner_id', user.id)

          if (resetError) {
            console.error('Notifikasi muncul, tetapi jadwal follow-up gagal direset:', resetError)
            continue
          }

          localStorage.setItem(key, 'shown')
          setLeads(current => current.map(item =>
            item.id === lead.id ? { ...item, next_follow_up: null } : item
          ))
          setSelected(current =>
            current?.id === lead.id ? { ...current, next_follow_up: null } : current
          )
        } catch (notificationError) {
          console.error('Gagal menampilkan pengingat follow-up:', notificationError)
        }
      }
    }

    void checkReminders()
    const timer = window.setInterval(() => void checkReminders(), 15_000)
    return () => window.clearInterval(timer)
  }, [leads])

  async function openDetails(lead: Lead) {
    setSelected(lead)
    setConversations([])

    const { data, error } = await supabase
      .from('crm_conversations')
      .select('id,message,direction,channel,created_at')
      .eq('owner_id', user.id)
      .eq('lead_id', lead.id)
      .order('created_at', { ascending: false })

    if (error) {
      setError(error.message)
      return
    }

    setConversations((data || []) as Conversation[])
  }

  function openFollowUpReminder(lead: Lead) {
    setReminderLead(lead)
    setReminderDate(formatDateTimeLocal(lead.next_follow_up))
  }

  async function saveFollowUpReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!reminderLead || !reminderDate) return

    const reminderISO = new Date(reminderDate).toISOString()
    setSavingReminder(true)
    setError('')

    const { error } = await supabase
      .from('crm_leads')
      .update({ next_follow_up: reminderISO })
      .eq('id', reminderLead.id)
      .eq('owner_id', user.id)

    if (error) {
      setError(`Pengingat gagal disimpan: ${error.message}`)
    } else {
      setLeads(current => current.map(lead =>
        lead.id === reminderLead.id ? { ...lead, next_follow_up: reminderISO } : lead
      ))
      setSelected(current =>
        current?.id === reminderLead.id ? { ...current, next_follow_up: reminderISO } : current
      )
      setReminderLead(null)
    }

    setSavingReminder(false)
  }

  function openNewForm() {
    setEditing(null)
    setForm({ ...emptyForm })
    setShowForm(true)
  }

  function openEditForm(lead: Lead) {
    setEditing(lead)

    setForm({
      name: lead.name || '',
      phone: normalizeIndonesianPhone(lead.phone),
      email: lead.email || '',
      temperature: lead.temperature || 'cold',
      status: lead.status || 'new',
      score: lead.score || 0,
      budget: formatIDInput(lead.budget),
      location: lead.location || '',
      property_type: lead.property_type || '',
      timeline: lead.timeline || '',
      payment_method: lead.payment_method || '',
      decision_maker: lead.decision_maker || '',
      buying_intent: lead.buying_intent || '',
      source: lead.source || 'WhatsApp',
      notes: lead.notes || '',
      next_follow_up: formatDateTimeLocal(lead.next_follow_up),
    })

    setShowForm(true)
  }

async function enablePushNotifications() {
  if (pushLoading) return

  setPushLoading(true)
  setPushStatus('')

  try {
    if (!('serviceWorker' in navigator)) {
      throw new Error('Browser tidak mendukung Service Worker.')
    }

    if (!('PushManager' in window)) {
      throw new Error('Browser tidak mendukung Push Notification.')
    }

    if (!('Notification' in window)) {
      throw new Error('Browser tidak mendukung izin notifikasi.')
    }

    const permission = await Notification.requestPermission()

    if (permission !== 'granted') {
      throw new Error('Izin notifikasi belum diberikan.')
    }

    const registration = await navigator.serviceWorker.ready

    let subscription = await registration.pushManager.getSubscription()

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(
          VAPID_PUBLIC_KEY,
        ),
      })
    }

    const subscriptionJSON = subscription.toJSON()

    const p256dh = subscriptionJSON.keys?.p256dh
    const auth = subscriptionJSON.keys?.auth

    if (!subscription.endpoint || !p256dh || !auth) {
      throw new Error('Data Push Subscription tidak lengkap.')
    }

    const { error } = await supabase
      .from('push_subscriptions')
      .insert({
        owner_id: user.id,
        endpoint: subscription.endpoint,
        p256dh,
        auth,
        user_agent: navigator.userAgent,
      })

    if (error && error.code !== '23505') {
      throw error
    }

    setPushEnabled(true)
    setPushStatus('Notifikasi berhasil diaktifkan pada perangkat ini.')
  } catch (err) {
    console.error('Push notification error:', err)

    setPushStatus(
      err instanceof Error
        ? err.message
        : 'Gagal mengaktifkan notifikasi.',
    )
  } finally {
    setPushLoading(false)
  }
}

  async function saveLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')

    const score = calculateLeadScore(form)

    const payload = {
      owner_id: user.id,
      name: form.name.trim(),
      phone: normalizeIndonesianPhone(form.phone) || null,
      email: form.email.trim() || null,
      temperature: getTemperature(score, form.status),
      status: form.status,
      score,
      budget: form.budget ? parseIDNumber(form.budget) : null,
      location: form.location.trim() || null,
      property_type: form.property_type.trim() || null,
      timeline: form.timeline.trim() || null,
      payment_method: form.payment_method.trim() || null,
      decision_maker: form.decision_maker.trim() || null,
      buying_intent: form.buying_intent.trim() || null,
      source: form.source.trim() || 'Lainnya',
      notes: form.notes.trim() || null,
      next_follow_up: form.next_follow_up
        ? new Date(form.next_follow_up).toISOString()
        : null,
    }

    const result = editing
      ? await supabase
          .from('crm_leads')
          .update(payload)
          .eq('id', editing.id)
          .eq('owner_id', user.id)
      : await supabase.from('crm_leads').insert(payload)

    if (result.error) {
      setError(result.error.message)
    } else {
      setShowForm(false)
      setEditing(null)
      await loadLeads()
    }

    setSaving(false)
  }

async function updateLeadStatus(lead: Lead, newStatus: Status) {
  if (lead.status === newStatus) return

  const previousStatus = lead.status
  const previousTemperature = lead.temperature
  const nextTemperature = getTemperature(lead.score, newStatus)

  setLeads(current =>
    current.map(item =>
      item.id === lead.id
        ? { ...item, status: newStatus, temperature: nextTemperature }
        : item
    )
  )

  setSelected(current =>
    current?.id === lead.id
      ? { ...current, status: newStatus, temperature: nextTemperature }
      : current
  )

  const { error } = await supabase
    .from('crm_leads')
    .update({ status: newStatus, temperature: nextTemperature })
    .eq('id', lead.id)
    .eq('owner_id', user.id)

  if (error) {
    setLeads(current =>
      current.map(item =>
        item.id === lead.id
          ? { ...item, status: previousStatus, temperature: previousTemperature }
          : item
      )
    )

    setSelected(current =>
      current?.id === lead.id
        ? { ...current, status: previousStatus, temperature: previousTemperature }
        : current
    )

    setError(`Status gagal diperbarui: ${error.message}`)
  }
}

  async function deleteLead(lead: Lead) {
    if (
      !window.confirm(
        `Hapus prospek ${lead.name}? Riwayat percakapan juga akan terhapus.`,
      )
    ) {
      return
    }

    const { error } = await supabase
      .from('crm_leads')
      .delete()
      .eq('id', lead.id)
      .eq('owner_id', user.id)

    if (error) {
      setError(error.message)
      return
    }

    if (selected?.id === lead.id) setSelected(null)

    await loadLeads()
  }

  async function addConversation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!selected || !message.trim()) return

    setSavingMessage(true)
    setError('')

    const { error } = await supabase
      .from('crm_conversations')
      .insert({
        owner_id: user.id,
        lead_id: selected.id,
        channel: 'whatsapp',
        direction: 'outbound',
        message: message.trim(),
      })

    if (error) {
      setError(error.message)
    } else {
      setMessage('')
      await openDetails(selected)
    }

    setSavingMessage(false)
  }

  const filtered = leads.filter(lead => {
    const term = search.toLowerCase()

    const matchesSearch =
      lead.name.toLowerCase().includes(term) ||
      (lead.phone || '').toLowerCase().includes(term) ||
      (lead.location || '').toLowerCase().includes(term)

    return (
      matchesSearch &&
      (filter === 'all' || lead.status === filter)
    )
  })

  const hotCount = leads.filter(
    lead => getTemperature(lead.score, lead.status) === 'hot',
  ).length

  const followUps = leads.filter(lead => {
    if (!lead.next_follow_up) return false

    return (
      new Date(lead.next_follow_up).getTime() <=
      new Date().setHours(23, 59, 59, 999)
    )
  }).length

  const previewScore = calculateLeadScore(form)
  const previewTemperature = getTemperature(previewScore, form.status)

  return (
    <main className="crm-page">
      <header className="crm-header">
        <button className="crm-back" onClick={onBack}>
          <ArrowLeft size={18} /> Dashboard
        </button>

        <div>
          <span className="crm-eyebrow">DT COMMAND CENTER</span>
          <h1>Property CRM</h1>
          <p>Kelola prospek dan proses penjualan properti.</p>
        </div>

<button
  type="button"
  className="crm-primary"
  onClick={() => void enablePushNotifications()}
  disabled={pushLoading || pushEnabled}
  style={{ marginRight: 8 }}
>
  {pushLoading ? (
    <LoaderCircle className="crm-spin" size={17} />
  ) : (
    <Bell size={17} />
  )}

  {pushEnabled ? 'Notifikasi Aktif' : 'Aktifkan Notifikasi'}
</button>

        <button
          className="crm-refresh"
          onClick={() => void loadLeads()}
          disabled={loading}
          aria-label="Refresh data"
        >
          <RefreshCw size={17} />
        </button>
      </header>

{pushStatus && (
  <div
    className="crm-error"
    role="status"
    style={{ marginBottom: 12 }}
  >
    {pushStatus}
  </div>
)}

      {error && <div className="crm-error">{error}</div>}

      <section className="crm-stats">
        <article>
          <Users />
          <span>Total Prospek</span>
          <strong>{leads.length}</strong>
        </article>

        <article>
          <Phone />
          <span>Hot Leads</span>
          <strong>{hotCount}</strong>
        </article>

        <article>
          <CalendarDays />
          <span>Follow-up</span>
          <strong>{followUps}</strong>
        </article>
      </section>

      <section className="crm-toolbar">
        <div className="crm-search">
          <Search size={18} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari nama, WhatsApp, lokasi..."
          />
        </div>

        <button className="crm-primary" onClick={openNewForm}>
          <Plus size={18} /> Tambah Prospek
        </button>
      </section>

      <div className="crm-filters">
        <button
          className={filter === 'all' ? 'active' : ''}
          onClick={() => setFilter('all')}
        >
          Semua ({leads.length})
        </button>

        {statuses.map(status => (
          <button
            key={status.value}
            className={filter === status.value ? 'active' : ''}
            onClick={() => setFilter(status.value)}
          >
            {status.label}
          </button>
        ))}
      </div>

      <section className="crm-lead-list">
<div className="crm-list-heading">
  <div>
    <h2>Pipeline Prospek</h2>
    <p>{filtered.length} prospek ditemukan</p>
  </div>

  <div className="crm-view-switch">
    <button
      type="button"
      className={viewMode === 'list' ? 'active' : ''}
      onClick={() => setViewMode('list')}
      aria-label="Tampilan daftar"
    >
      <List size={16} />
      <span>List</span>
    </button>

    <button
      type="button"
      className={viewMode === 'kanban' ? 'active' : ''}
      onClick={() => {
        setFilter('all')
        setViewMode('kanban')
      }}
      aria-label="Tampilan kanban"
    >
      <Columns3 size={16} />
      <span>Kanban</span>
    </button>
  </div>
</div>


        {loading ? (
          <div className="crm-empty">
            <LoaderCircle className="crm-spin" />
            Memuat data...
          </div>
        ) : viewMode === 'kanban' ? (
          <div className="crm-kanban">
            {statuses.map(status => {
              const columnLeads = leads.filter(lead => {
                const term = search.toLowerCase()

                return (
                  lead.status === status.value &&
                  (
                    lead.name.toLowerCase().includes(term) ||
                    (lead.phone || '').toLowerCase().includes(term) ||
                    (lead.location || '').toLowerCase().includes(term)
                  )
                )
              })

              return (
                <section
                  className={`crm-kanban-column ${status.value}`}
                  key={status.value}
                >
                  <div className="crm-kanban-heading">
                    <div>
                      <span
                        className={`crm-kanban-dot ${status.value}`}
                      />
                      <strong>{status.label}</strong>
                    </div>

                    <span className="crm-kanban-count">
                      {columnLeads.length}
                    </span>
                  </div>

                  <div className="crm-kanban-cards">
                    {columnLeads.length === 0 ? (
                      <div className="crm-kanban-empty">
                        Belum ada prospek
                      </div>
                    ) : (
                      columnLeads.map(lead => (
                        <article
                          className="crm-kanban-card"
                          key={lead.id}
                        >
                          <button
                            type="button"
                            className="crm-kanban-card-main"
                            onClick={() => void openDetails(lead)}
                          >
                            <div className="crm-kanban-card-top">
                              <div className="crm-lead-avatar">
                                {lead.name.slice(0, 1).toUpperCase()}
                              </div>

                              <span
                                className={`crm-temperature ${getTemperature(lead.score, lead.status)}`}
                              >
                                {getTemperature(lead.score, lead.status).toUpperCase()}
                              </span>
                            </div>

                            <strong className="crm-kanban-name">
                              {lead.name}
                            </strong>

                            <span className="crm-kanban-location">
                              <MapPin size={12} />
                              {lead.location || 'Lokasi belum ditentukan'}
                            </span>

                            <div className="crm-kanban-budget">
                              <small>Budget</small>
                              <strong>{money(lead.budget)}</strong>
                            </div>

                            <div className="crm-kanban-score">
                              <div>
                                <small>Lead score</small>
                                <strong>{lead.score}/100</strong>
                              </div>

                              <div className="crm-kanban-score-track">
                                <span
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.max(0, lead.score)
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </button>

                          <div className="crm-kanban-actions">
                            <select
                              aria-label={`Ubah status ${lead.name}`}
                              value={lead.status}
                              onChange={event =>
                                void updateLeadStatus(
                                  lead,
                                  event.target.value as Status
                                )
                              }
                            >
                              {statuses.map(option => (
                                <option
                                  key={option.value}
                                  value={option.value}
                                >
                                  {option.label}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() => openEditForm(lead)}
                              aria-label={`Edit ${lead.name}`}
                            >
                              <Pencil size={14} />
                            </button>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </section>
              )
            })}
          </div>
        ) : filtered.length === 0 ? (
          <div className="crm-empty">
            <Users size={30} />
            <strong>Belum ada prospek</strong>
            <span>
              Tambahkan calon pembeli pertama untuk mulai menggunakan CRM.
            </span>
          </div>
        ) : (
          filtered.map(lead => {
            const whatsappUrl = getWhatsAppUrl(lead.phone)

            return (
              <article className="crm-lead-card" key={lead.id}>
                <button
                  type="button"
                  className="crm-lead-main"
                  onClick={() => void openDetails(lead)}
                >
                  <div className="crm-lead-avatar">
                    {lead.name.slice(0, 1).toUpperCase()}
                  </div>

                  <div className="crm-lead-copy">
                    <strong>{lead.name}</strong>
                    <small>
                      <MapPin size={13} />
                      {lead.location || 'Lokasi belum ditentukan'}
                    </small>
                  </div>

                  <div className="crm-lead-meta">
                    <span className={`crm-status ${lead.status}`}>
                      {statusLabel(lead.status)}
                    </span>

                    <span
                      className={`crm-temperature ${getTemperature(lead.score, lead.status)}`}
                    >
                      {getTemperature(lead.score, lead.status).toUpperCase()}
                    </span>

                    <small>Skor {lead.score}/100</small>
                  </div>

                  <ChevronDown
                    className="crm-card-chevron"
                    size={17}
                  />
                </button>

                <div className="crm-lead-bottom">
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                    }}
                  >
                    <span>{money(lead.budget)}</span>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        width: 'fit-content',
                        padding: '4px 9px',
                        borderRadius: 999,
                        background: 'rgba(37, 99, 235, 0.09)',
                        color: '#2563eb',
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      Sumber: {lead.source?.trim() || 'Belum diisi'}
                    </span>

                    {whatsappUrl ? (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={event => event.stopPropagation()}
                        style={{
                          color: '#16a34a',
                          fontWeight: 600,
                          fontSize: 13,
                          textDecoration: 'none',
                        }}
                      >
                        <Phone
                          size={13}
                          style={{
                            display: 'inline',
                            marginRight: 5,
                          }}
                        />
                        {lead.phone}
                      </a>
                    ) : (
                      <span style={{ fontSize: 12, opacity: 0.6 }}>
                        {lead.phone || 'Nomor WhatsApp belum tersedia'}
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => openFollowUpReminder(lead)}
                      aria-label={`Atur pengingat follow-up ${lead.name}`}
                      title="Atur pengingat follow-up"
                    >
                      <CalendarClock size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditForm(lead)}
                      aria-label="Edit prospek"
                      title="Edit prospek"
                    >
                      <Pencil size={16} />
                    </button>

                    <button
                      type="button"
                      onClick={() => void deleteLead(lead)}
                      aria-label="Hapus prospek"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </article>
            )
          })
        )}
      </section>

      {reminderLead && (
        <div className="crm-modal-backdrop" onClick={() => setReminderLead(null)}>
          <form
            className="crm-modal"
            onSubmit={saveFollowUpReminder}
            onClick={event => event.stopPropagation()}
          >
            <div className="crm-modal-heading">
              <div>
                <h2>Pengingat Follow-up</h2>
                <p>Atur tanggal dan jam untuk {reminderLead.name}.</p>
              </div>
              <button type="button" onClick={() => setReminderLead(null)} aria-label="Tutup">
                <X />
              </button>
            </div>

            <label>
              Tanggal dan jam pengingat
              <input
                type="datetime-local"
                required
                value={reminderDate}
                onChange={event => setReminderDate(event.target.value)}
              />
            </label>

            <p className="crm-muted">
              Notifikasi akan muncul saat DT COMMAND CENTER terbuka dan izin notifikasi perangkat sudah aktif.
            </p>

            <div className="crm-modal-actions">
              <button type="button" className="crm-secondary" onClick={() => setReminderLead(null)}>
                Batal
              </button>
              <button type="submit" className="crm-primary" disabled={savingReminder || !reminderDate}>
                {savingReminder ? <LoaderCircle className="crm-spin" /> : <Save size={17} />}
                {savingReminder ? 'Menyimpan...' : 'Simpan Pengingat'}
              </button>
            </div>
          </form>
        </div>
      )}

      {showForm && (
        <div className="crm-modal-backdrop">
          <form className="crm-modal" onSubmit={saveLead}>
            <div className="crm-modal-heading">
              <div>
                <h2>{editing ? 'Edit Prospek' : 'Tambah Prospek'}</h2>
                <p>Informasi calon pembeli properti</p>
              </div>

              <button
                type="button"
                onClick={() => setShowForm(false)}
              >
                <X />
              </button>
            </div>

            <label>
              Nama calon pembeli *
              <input
                required
                value={form.name}
                onChange={e =>
                  setForm({ ...form, name: e.target.value })
                }
                placeholder="Nama lengkap"
              />
            </label>

            <label>
              Nomor WhatsApp
              <input
                value={form.phone}
                onChange={e =>
                  setForm({ ...form, phone: normalizeIndonesianPhone(e.target.value) })
                }
                placeholder="08xxxxxxxxxx"
              />
            </label>

            <label>
              Email
              <input
                type="email"
                value={form.email}
                onChange={e =>
                  setForm({ ...form, email: e.target.value })
                }
                placeholder="email@contoh.com"
              />
            </label>

            <label>
              Budget (Rp)
              <input
                type="text"
                inputMode="numeric"
                value={form.budget}
                onChange={e =>
                  setForm({ ...form, budget: formatIDInput(e.target.value) })
                }
                placeholder="Contoh: 650.000.000"
              />
            </label>

            <label>
              Lokasi yang diminati
              <input
                value={form.location}
                onChange={e =>
                  setForm({ ...form, location: e.target.value })
                }
                placeholder="Contoh: Gunung Sindur"
              />
            </label>

            <label>
              Jenis properti
              <select
                value={form.property_type}
                onChange={e =>
                  setForm({ ...form, property_type: e.target.value })
                }
              >
                {form.property_type && !propertyTypes.includes(form.property_type as typeof propertyTypes[number]) && (
                  <option value={form.property_type}>Tersimpan: {form.property_type}</option>
                )}
                <option value="">Pilih jenis properti</option>
                {propertyTypes.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
            </label>

            <label>
              Status pipeline
              <select
                value={form.status}
                onChange={e =>
                  setForm({
                    ...form,
                    status: e.target.value as Status,
                  })
                }
              >
                {statuses.map(status => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </label>

            <div
              style={{
                padding: 14,
                borderRadius: 12,
                background: 'rgba(128,128,128,0.10)',
                margin: '8px 0',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div>
                  <small>Lead Score Otomatis</small>
                  <div
                    style={{
                      fontSize: 28,
                      fontWeight: 800,
                      marginTop: 4,
                    }}
                  >
                    {previewScore}
                    <span style={{ fontSize: 14, fontWeight: 400 }}>
                      /100
                    </span>
                  </div>
                </div>

                <span
                  className={`crm-temperature ${previewTemperature}`}
                >
                  {previewTemperature.toUpperCase()}
                </span>
                <small className="crm-temperature-hint">
                  {form.status === 'survey' || form.status === 'negotiation' || form.status === 'won'
                    ? 'HOT otomatis karena sudah masuk tahap survey atau setelahnya.'
                    : 'HOT akan aktif otomatis setelah status mencapai Survey.'}
                </small>
              </div>

              <div
                style={{
                  height: 7,
                  background: 'rgba(128,128,128,0.2)',
                  borderRadius: 10,
                  overflow: 'hidden',
                  marginTop: 12,
                }}
              >
                <div
                  style={{
                    width: `${previewScore}%`,
                    height: '100%',
                    background:
                      previewTemperature === 'hot'
                        ? '#16a34a'
                        : previewTemperature === 'warm'
                          ? '#d97706'
                          : '#64748b',
                    borderRadius: 10,
                    transition: 'width 0.2s ease',
                  }}
                />
              </div>

              <small style={{ display: 'block', marginTop: 9 }}>
                Skor dihitung berdasarkan kelengkapan informasi dan
                kesiapan pembelian.
              </small>
            </div>

            <label>
              Rencana pembelian
              <input
                value={form.timeline}
                onChange={e =>
                  setForm({ ...form, timeline: e.target.value })
                }
                placeholder="Contoh: 1–3 bulan"
              />
            </label>

            <label>
              Metode pembayaran
              <select
                value={form.payment_method}
                onChange={e =>
                  setForm({ ...form, payment_method: e.target.value })
                }
              >
                {form.payment_method && !paymentMethods.includes(form.payment_method as typeof paymentMethods[number]) && (
                  <option value={form.payment_method}>Tersimpan: {form.payment_method}</option>
                )}
                <option value="">Pilih metode pembayaran</option>
                {paymentMethods.map(method => (
                  <option key={method} value={method}>{method}</option>
                ))}
              </select>
            </label>

            <label>
              Pengambil keputusan
              <input
                value={form.decision_maker}
                onChange={e =>
                  setForm({
                    ...form,
                    decision_maker: e.target.value,
                  })
                }
                placeholder="Pembeli sendiri, pasangan..."
              />
            </label>

            <label>
              Buying intent
              <textarea
                value={form.buying_intent}
                onChange={e =>
                  setForm({
                    ...form,
                    buying_intent: e.target.value,
                  })
                }
                placeholder="Kebutuhan dan alasan membeli"
              />
            </label>

            <label>
              Sumber prospek
              <select
                value={form.source}
                onChange={e =>
                  setForm({ ...form, source: e.target.value })
                }
              >
                {!leadSources.includes(form.source as typeof leadSources[number]) && form.source && (
                  <option value={form.source}>Tersimpan: {form.source}</option>
                )}
                {leadSources.map(source => (
                  <option key={source} value={source}>{source}</option>
                ))}
              </select>
            </label>

            <label>
              Jadwal follow-up
              <input
                type="datetime-local"
                value={form.next_follow_up}
                onChange={e =>
                  setForm({
                    ...form,
                    next_follow_up: e.target.value,
                  })
                }
              />
            </label>

            <label>
              Catatan
              <textarea
                value={form.notes}
                onChange={e =>
                  setForm({ ...form, notes: e.target.value })
                }
                placeholder="Catatan tambahan..."
              />
            </label>

            <div className="crm-modal-actions">
              <button
                type="button"
                className="crm-secondary"
                onClick={() => setShowForm(false)}
              >
                Batal
              </button>

              <button
                type="submit"
                className="crm-primary"
                disabled={saving}
              >
                {saving ? (
                  <LoaderCircle className="crm-spin" />
                ) : (
                  <Save size={17} />
                )}
                {saving ? 'Menyimpan...' : 'Simpan Prospek'}
              </button>
            </div>
          </form>
        </div>
      )}

      {selected && (
        <div
          className="crm-modal-backdrop"
          onClick={() => setSelected(null)}
        >
          <section
            className="crm-modal crm-detail"
            onClick={e => e.stopPropagation()}
          >
            <div className="crm-modal-heading">
              <div>
                <h2>{selected.name}</h2>
                <p>Detail prospek dan riwayat komunikasi</p>
              </div>

              <button onClick={() => setSelected(null)}>
                <X />
              </button>
            </div>

            <div className="crm-detail-grid">
              <div>
                <small>WhatsApp</small>
                {getWhatsAppUrl(selected.phone) ? (
                  <a
                    href={getWhatsAppUrl(selected.phone)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'block',
                      color: '#16a34a',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    <Phone
                      size={14}
                      style={{
                        display: 'inline',
                        marginRight: 5,
                      }}
                    />
                    {selected.phone}
                  </a>
                ) : (
                  <strong>{selected.phone || '-'}</strong>
                )}
              </div>

              <div>
                <small>Sumber Prospek</small>
                <strong>{selected.source?.trim() || 'Belum diisi'}</strong>
              </div>

              <div>
                <small>Budget</small>
                <strong>{money(selected.budget)}</strong>
              </div>

              <div>
                <small>Lokasi</small>
                <strong>{selected.location || '-'}</strong>
              </div>

              <div>
                <small>Jenis properti</small>
                <strong>{selected.property_type || '-'}</strong>
              </div>

              <div>
                <small>Status</small>
                <strong>{statusLabel(selected.status)}</strong>
              </div>

              <div>
                <small>Skor</small>
                <strong>
                  {selected.score}/100 ·{' '}
                  {getTemperature(selected.score, selected.status).toUpperCase()}
                </strong>
              </div>
            </div>

            <button
              className="crm-primary crm-edit-detail"
              onClick={() => {
                setSelected(null)
                openEditForm(selected)
              }}
            >
              <Pencil size={16} /> Edit prospek
            </button>

            <div className="crm-conversations">
              <h3>
                <MessageSquare size={17} /> Riwayat komunikasi
              </h3>

              {conversations.length === 0 ? (
                <p className="crm-muted">
                  Belum ada riwayat komunikasi.
                </p>
              ) : (
                conversations.map(conversation => (
                  <div
                    className="crm-message"
                    key={conversation.id}
                  >
                    <small>
                      {conversation.direction === 'outbound'
                        ? 'Pesan keluar'
                        : 'Pesan masuk'}{' '}
                      ·{' '}
                      {new Date(
                        conversation.created_at,
                      ).toLocaleString('id-ID')}
                    </small>

                    <p>{conversation.message}</p>
                  </div>
                ))
              )}

              <form
                onSubmit={addConversation}
                className="crm-message-form"
              >
                <textarea
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  placeholder="Catat komunikasi atau follow-up..."
                  required
                />

                <button
                  className="crm-primary"
                  disabled={savingMessage}
                >
                  {savingMessage
                    ? 'Menyimpan...'
                    : 'Simpan catatan'}
                </button>
              </form>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}