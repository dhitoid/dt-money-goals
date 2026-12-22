import WebsiteAssets from './WebsiteAssets'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  Activity,
  ArrowLeft,
  ExternalLink,
  Globe,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Server,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { supabase } from './lib/supabase'

type Website = {
  id: string
  owner_id: string
  client_id: string | null
  name: string
  url: string
  description: string | null
  website_type: 'personal' | 'client' | 'internal'
  platform: string | null
  hosting_provider: string | null
  hosting_plan: string | null
  status: 'active' | 'inactive' | 'maintenance' | 'development' | 'archived'
  start_date: string | null
  launch_date: string | null
  monthly_revenue: number
  notes: string | null
  created_at: string
}

type Client = {
  id: string
  name: string
  company_name: string | null
}

type Props = {
  user: User
  onBack: () => void
}

type WebsiteForm = {
  name: string
  url: string
  description: string
  website_type: 'personal' | 'client' | 'internal'
  client_id: string
  platform: string
  hosting_provider: string
  hosting_plan: string
  status: Website['status']
  monthly_revenue: string
  notes: string
}

const emptyForm: WebsiteForm = {
  name: '',
  url: '',
  description: '',
  website_type: 'client',
  client_id: '',
  platform: 'WordPress',
  hosting_provider: '',
  hosting_plan: '',
  status: 'active',
  monthly_revenue: '0',
  notes: '',
}

const rupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value || 0)

const statusLabels: Record<Website['status'], string> = {
  active: 'Aktif',
  inactive: 'Tidak aktif',
  maintenance: 'Maintenance',
  development: 'Development',
  archived: 'Arsip',
}

function normalizeUrl(value: string) {
  const clean = value.trim()
  if (!clean) return ''

  return /^https?:\/\//i.test(clean)
    ? clean
    : `https://${clean}`
}

export default function WebsiteManager({ user, onBack }: Props) {
  const [websites, setWebsites] = useState<Website[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Website | null>(null)
  const [form, setForm] = useState<WebsiteForm>(emptyForm)
  const [showAssets, setShowAssets] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    const [websiteResult, clientResult] = await Promise.all([
      supabase
        .from('wm_websites')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false }),

      supabase
        .from('wm_clients')
        .select('id,name,company_name')
        .eq('owner_id', user.id)
        .order('name'),
    ])

    if (websiteResult.error || clientResult.error) {
      setError(
        websiteResult.error?.message ||
        clientResult.error?.message ||
        'Gagal memuat data.'
      )
    }

    setWebsites((websiteResult.data || []) as Website[])
    setClients((clientResult.data || []) as Client[])
    setLoading(false)
  }, [user.id])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    if (!query) return websites

    return websites.filter(item =>
      [
        item.name,
        item.url,
        item.platform,
        item.hosting_provider,
      ].some(value => value?.toLowerCase().includes(query))
    )
  }, [websites, search])

  const stats = useMemo(() => ({
    total: websites.length,
    active: websites.filter(item => item.status === 'active').length,
    maintenance: websites.filter(item => item.status === 'maintenance').length,
    revenue: websites.reduce(
      (sum, item) => sum + Number(item.monthly_revenue || 0),
      0
    ),
  }), [websites])

  function openNewForm() {
    setEditing(null)
    setForm(emptyForm)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  function openEditForm(item: Website) {
    setEditing(item)
    setForm({
      name: item.name,
      url: item.url,
      description: item.description || '',
      website_type: item.website_type,
      client_id: item.client_id || '',
      platform: item.platform || '',
      hosting_provider: item.hosting_provider || '',
      hosting_plan: item.hosting_plan || '',
      status: item.status,
      monthly_revenue: String(item.monthly_revenue || 0),
      notes: item.notes || '',
    })
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  function updateForm<K extends keyof WebsiteForm>(
    key: K,
    value: WebsiteForm[K]
  ) {
    setForm(previous => ({ ...previous, [key]: value }))
  }

  async function saveWebsite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const name = form.name.trim()
    const url = normalizeUrl(form.url)

    if (!name || !url) {
      setError('Nama dan URL website wajib diisi.')
      return
    }

    try {
      new URL(url)
    } catch {
      setError('Format URL website tidak valid.')
      return
    }

    const revenue = Number(form.monthly_revenue)

    if (!Number.isFinite(revenue) || revenue < 0) {
      setError('Pendapatan bulanan tidak valid.')
      return
    }

    setSaving(true)

    const payload = {
      owner_id: user.id,
      name,
      url,
      description: form.description.trim() || null,
      website_type: form.website_type,
      client_id:
        form.website_type === 'client' && form.client_id
          ? form.client_id
          : null,
      platform: form.platform.trim() || null,
      hosting_provider: form.hosting_provider.trim() || null,
      hosting_plan: form.hosting_plan.trim() || null,
      status: form.status,
      monthly_revenue: revenue,
      notes: form.notes.trim() || null,
    }

    const result = editing
      ? await supabase
          .from('wm_websites')
          .update(payload)
          .eq('id', editing.id)
          .eq('owner_id', user.id)
      : await supabase
          .from('wm_websites')
          .insert(payload)

    setSaving(false)

    if (result.error) {
      setError(result.error.message)
      return
    }

    setShowForm(false)
    setEditing(null)
    setForm(emptyForm)
    setSuccess(editing ? 'Website berhasil diperbarui.' : 'Website berhasil ditambahkan.')

    await loadData()
  }

  async function deleteWebsite(item: Website) {
    const confirmed = window.confirm(
      `Hapus website "${item.name}"? Data domain, monitoring, maintenance, transaksi, dan invoice yang terhubung juga akan terhapus.`
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    const { error: deleteError } = await supabase
      .from('wm_websites')
      .delete()
      .eq('id', item.id)
      .eq('owner_id', user.id)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    setSuccess('Website berhasil dihapus.')
    await loadData()
  }

  if (showAssets) {
    return (
      <WebsiteAssets
        user={user}
        onBack={() => setShowAssets(false)}
      />
    )
  }

  return (
    <div className="wm-page">
      <header className="wm-header">
        <button className="wm-back" onClick={onBack}>
          <ArrowLeft size={17} />
          Command Center
        </button>

        <div className="wm-heading">
          <span className="wm-eyebrow">DT COMMAND CENTER / MODULE</span>
          <h1>Website Manager</h1>
          <p>Kelola website pribadi, proyek, dan website klien.</p>
        </div>

        <button className="wm-refresh" onClick={() => void loadData()}>
          <RefreshCw size={16} />
          Refresh
        </button>
        <button
          className="wm-refresh"
          onClick={() => setShowAssets(true)}
        >
          <Users size={16} />
          Klien & Domain
        </button>
      </header>

      {error && <div className="wm-alert error">{error}</div>}
      {success && <div className="wm-alert success">{success}</div>}

      <section className="wm-stats">
        <article>
          <Globe size={20} />
          <span>Total website</span>
          <strong>{loading ? '...' : stats.total}</strong>
        </article>
        <article>
          <Activity size={20} />
          <span>Website aktif</span>
          <strong>{loading ? '...' : stats.active}</strong>
        </article>
        <article>
          <Server size={20} />
          <span>Maintenance</span>
          <strong>{loading ? '...' : stats.maintenance}</strong>
        </article>
        <article>
          <Users size={20} />
          <span>Total klien</span>
          <strong>{loading ? '...' : clients.length}</strong>
        </article>
      </section>

      <section className="wm-revenue">
        <div>
          <span>Potensi pendapatan bulanan</span>
          <strong>{rupiah(stats.revenue)}</strong>
          <small>Akumulasi nilai monthly_revenue website.</small>
        </div>
        <Globe size={28} />
      </section>

      <section className="wm-list-panel">
        <div className="wm-list-heading">
          <div>
            <h2>Daftar website</h2>
            <p>Website yang terdaftar di akun ini.</p>
          </div>
          <button className="wm-primary" onClick={openNewForm}>
            <Plus size={17} />
            Tambah website
          </button>
        </div>

        <label className="wm-search">
          <Search size={17} />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Cari nama, URL, platform..."
          />
        </label>

        {loading ? (
          <div className="wm-empty">
            <LoaderCircle className="wm-spin" size={22} />
            Memuat website...
          </div>
        ) : filtered.length === 0 ? (
          <div className="wm-empty">
            <Globe size={30} />
            <strong>
              {search ? 'Website tidak ditemukan' : 'Belum ada website'}
            </strong>
            <span>
              {search
                ? 'Coba kata pencarian lain.'
                : 'Tambahkan website pertama untuk mulai mengelola proyek.'}
            </span>
            {!search && (
              <button className="wm-primary" onClick={openNewForm}>
                <Plus size={16} /> Tambah website
              </button>
            )}
          </div>
        ) : (
          <div className="wm-website-list">
            {filtered.map(item => {
              const client = clients.find(c => c.id === item.client_id)

              return (
                <article className="wm-website-card" key={item.id}>
                  <div className="wm-website-icon">
                    <Globe size={21} />
                  </div>

                  <div className="wm-website-info">
                    <div className="wm-website-title">
                      <strong>{item.name}</strong>
                      <span className={`wm-status ${item.status}`}>
                        {statusLabels[item.status]}
                      </span>
                    </div>

                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {item.url}
                      <ExternalLink size={12} />
                    </a>

                    <div className="wm-website-meta">
                      <span>{item.platform || 'Platform belum diatur'}</span>
                      <span>{client?.name || (item.website_type === 'personal' ? 'Website pribadi' : 'Internal')}</span>
                    </div>
                  </div>

                  <div className="wm-website-actions">
                    <button onClick={() => openEditForm(item)}>Edit</button>
                    <button
                      className="danger"
                      onClick={() => void deleteWebsite(item)}
                      aria-label={`Hapus ${item.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {showForm && (
        <div className="wm-modal-backdrop">
          <form className="wm-modal" onSubmit={saveWebsite}>
            <div className="wm-modal-heading">
              <div>
                <span className="wm-eyebrow">WEBSITE RECORD</span>
                <h2>{editing ? 'Edit website' : 'Tambah website'}</h2>
              </div>
              <button
                type="button"
                className="wm-close"
                onClick={() => setShowForm(false)}
              >
                <X size={19} />
              </button>
            </div>

            <label>
              Nama website *
              <input
                value={form.name}
                onChange={e => updateForm('name', e.target.value)}
                placeholder="Contoh: DT NFC ID"
                required
              />
            </label>

            <label>
              URL website *
              <input
                type="url"
                inputMode="url"
                value={form.url}
                onChange={e => updateForm('url', e.target.value)}
                placeholder="https://domain.com"
                required
              />
            </label>

            <label>
              Jenis website
              <select
                value={form.website_type}
                onChange={e => updateForm('website_type', e.target.value as WebsiteForm['website_type'])}
              >
                <option value="personal">Pribadi</option>
                <option value="client">Klien</option>
                <option value="internal">Internal</option>
              </select>
            </label>

            {form.website_type === 'client' && (
              <label>
                Klien
                <select
                  value={form.client_id}
                  onChange={e => updateForm('client_id', e.target.value)}
                >
                  <option value="">Pilih klien (opsional)</option>
                  {clients.map(client => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                      {client.company_name ? ` — ${client.company_name}` : ''}
                    </option>
                  ))}
                </select>
                {clients.length === 0 && (
                  <small>Belum ada klien. Data klien dapat ditambahkan pada tahap berikutnya.</small>
                )}
              </label>
            )}

            <div className="wm-form-grid">
              <label>
                Platform
                <input
                  value={form.platform}
                  onChange={e => updateForm('platform', e.target.value)}
                  placeholder="WordPress, React..."
                />
              </label>
              <label>
                Status
                <select
                  value={form.status}
                  onChange={e => updateForm('status', e.target.value as WebsiteForm['status'])}
                >
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              Provider hosting
              <input
                value={form.hosting_provider}
                onChange={e => updateForm('hosting_provider', e.target.value)}
                placeholder="Vercel, Hostinger..."
              />
            </label>

            <label>
              Paket hosting
              <input
                value={form.hosting_plan}
                onChange={e => updateForm('hosting_plan', e.target.value)}
                placeholder="Free, Business..."
              />
            </label>

            <label>
              Pendapatan bulanan (Rp)
              <input
                type="number"
                min="0"
                inputMode="numeric"
                value={form.monthly_revenue}
                onChange={e => updateForm('monthly_revenue', e.target.value)}
              />
            </label>

            <label>
              Deskripsi
              <textarea
                value={form.description}
                onChange={e => updateForm('description', e.target.value)}
                rows={2}
              />
            </label>

            <label>
              Catatan
              <textarea
                value={form.notes}
                onChange={e => updateForm('notes', e.target.value)}
                rows={2}
              />
            </label>

            {error && <div className="wm-alert error">{error}</div>}

            <div className="wm-modal-actions">
              <button
                type="button"
                className="wm-secondary"
                onClick={() => setShowForm(false)}
              >
                Batal
              </button>
              <button className="wm-primary" type="submit" disabled={saving}>
                {saving ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Simpan website'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}