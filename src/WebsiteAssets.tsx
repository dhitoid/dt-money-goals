import { useCallback, useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  ArrowLeft, Plus, RefreshCw, Search, Users, Globe,
  Pencil, Trash2, X, LoaderCircle, ShieldCheck,
} from 'lucide-react'
import { supabase } from './lib/supabase'

type Props = {
  user: User
  onBack: () => void
}

type Client = {
  id: string
  name: string
  company_name: string | null
  email: string | null
  phone: string | null
  whatsapp: string | null
  address: string | null
  notes: string | null
  status: 'active' | 'inactive' | 'prospect'
}

type Website = {
  id: string
  name: string
}

type Domain = {
  id: string
  website_id: string
  domain_name: string
  registrar: string | null
  hosting_provider: string | null
  registration_date: string | null
  expiry_date: string | null
  ssl_status: 'active' | 'expiring' | 'expired' | 'unknown'
  ssl_expiry_date: string | null
  auto_renew: boolean
  cost: number
  billing_cycle: 'monthly' | 'yearly' | 'one_time'
  notes: string | null
}

type Tab = 'clients' | 'domains'

const money = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value || 0)

const dateText = (value: string | null) =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Belum diatur'

const emptyClient = {
  name: '',
  company_name: '',
  email: '',
  phone: '',
  whatsapp: '',
  address: '',
  notes: '',
  status: 'active' as Client['status'],
}

const emptyDomain = {
  website_id: '',
  domain_name: '',
  registrar: '',
  hosting_provider: '',
  registration_date: '',
  expiry_date: '',
  ssl_status: 'unknown' as Domain['ssl_status'],
  ssl_expiry_date: '',
  auto_renew: false,
  cost: '0',
  billing_cycle: 'yearly' as Domain['billing_cycle'],
  notes: '',
}

export default function WebsiteAssets({ user, onBack }: Props) {
  const [tab, setTab] = useState<Tab>('clients')
  const [clients, setClients] = useState<Client[]>([])
  const [websites, setWebsites] = useState<Website[]>([])
  const [domains, setDomains] = useState<Domain[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)
  const [editingDomain, setEditingDomain] = useState<Domain | null>(null)
  const [clientForm, setClientForm] = useState(emptyClient)
  const [domainForm, setDomainForm] = useState(emptyDomain)

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')

    const [clientResult, websiteResult, domainResult] = await Promise.all([
      supabase
        .from('wm_clients')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false }),

      supabase
        .from('wm_websites')
        .select('id,name')
        .eq('owner_id', user.id)
        .order('name'),

      supabase
        .from('wm_domains')
        .select('*')
        .eq('owner_id', user.id)
        .order('expiry_date', { ascending: true, nullsFirst: false }),
    ])

    const firstError =
      clientResult.error || websiteResult.error || domainResult.error

    if (firstError) setError(firstError.message)

    setClients((clientResult.data || []) as Client[])
    setWebsites((websiteResult.data || []) as Website[])
    setDomains((domainResult.data || []) as Domain[])
    setLoading(false)
  }, [user.id])

  useEffect(() => {
    void loadData()
  }, [loadData])

  function openClient(item?: Client) {
    setEditingClient(item || null)
    setEditingDomain(null)
    setClientForm(item ? {
      name: item.name,
      company_name: item.company_name || '',
      email: item.email || '',
      phone: item.phone || '',
      whatsapp: item.whatsapp || '',
      address: item.address || '',
      notes: item.notes || '',
      status: item.status,
    } : emptyClient)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  function openDomain(item?: Domain) {
    setEditingDomain(item || null)
    setEditingClient(null)
    setDomainForm(item ? {
      website_id: item.website_id,
      domain_name: item.domain_name,
      registrar: item.registrar || '',
      hosting_provider: item.hosting_provider || '',
      registration_date: item.registration_date || '',
      expiry_date: item.expiry_date || '',
      ssl_status: item.ssl_status,
      ssl_expiry_date: item.ssl_expiry_date || '',
      auto_renew: item.auto_renew,
      cost: String(item.cost || 0),
      billing_cycle: item.billing_cycle,
      notes: item.notes || '',
    } : {
      ...emptyDomain,
      website_id: websites[0]?.id || '',
    })
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  async function saveClient(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    const payload = {
      owner_id: user.id,
      name: clientForm.name.trim(),
      company_name: clientForm.company_name.trim() || null,
      email: clientForm.email.trim() || null,
      phone: clientForm.phone.trim() || null,
      whatsapp: clientForm.whatsapp.trim() || null,
      address: clientForm.address.trim() || null,
      notes: clientForm.notes.trim() || null,
      status: clientForm.status,
    }

    const result = editingClient
      ? await supabase
          .from('wm_clients')
          .update(payload)
          .eq('id', editingClient.id)
          .eq('owner_id', user.id)
      : await supabase.from('wm_clients').insert(payload)

    setSaving(false)

    if (result.error) {
      setError(result.error.message)
      return
    }

    setShowForm(false)
    setSuccess(editingClient ? 'Data klien diperbarui.' : 'Klien berhasil ditambahkan.')
    await loadData()
  }

  async function saveDomain(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    if (!domainForm.website_id) {
      setSaving(false)
      setError('Pilih website terlebih dahulu.')
      return
    }

    const cost = Number(domainForm.cost)

    if (!Number.isFinite(cost) || cost < 0) {
      setSaving(false)
      setError('Biaya domain tidak valid.')
      return
    }

    const payload = {
      owner_id: user.id,
      website_id: domainForm.website_id,
      domain_name: domainForm.domain_name.trim().toLowerCase(),
      registrar: domainForm.registrar.trim() || null,
      hosting_provider: domainForm.hosting_provider.trim() || null,
      registration_date: domainForm.registration_date || null,
      expiry_date: domainForm.expiry_date || null,
      ssl_status: domainForm.ssl_status,
      ssl_expiry_date: domainForm.ssl_expiry_date || null,
      auto_renew: domainForm.auto_renew,
      cost,
      billing_cycle: domainForm.billing_cycle,
      notes: domainForm.notes.trim() || null,
    }

    const result = editingDomain
      ? await supabase
          .from('wm_domains')
          .update(payload)
          .eq('id', editingDomain.id)
          .eq('owner_id', user.id)
      : await supabase.from('wm_domains').insert(payload)

    setSaving(false)

    if (result.error) {
      setError(result.error.message)
      return
    }

    setShowForm(false)
    setSuccess(editingDomain ? 'Domain berhasil diperbarui.' : 'Domain berhasil ditambahkan.')
    await loadData()
  }

  async function deleteClient(item: Client) {
    const confirmed = window.confirm(
      `Hapus klien "${item.name}"? Website yang terhubung tidak akan dihapus, tetapi relasi kliennya akan dilepas.`
    )
    if (!confirmed) return

    const { error } = await supabase
      .from('wm_clients')
      .delete()
      .eq('id', item.id)
      .eq('owner_id', user.id)

    if (error) {
      setError(error.message)
      return
    }

    setSuccess('Klien berhasil dihapus.')
    await loadData()
  }

  async function deleteDomain(item: Domain) {
    if (!window.confirm(`Hapus data domain ${item.domain_name}?`)) return

    const { error } = await supabase
      .from('wm_domains')
      .delete()
      .eq('id', item.id)
      .eq('owner_id', user.id)

    if (error) {
      setError(error.message)
      return
    }

    setSuccess('Data domain berhasil dihapus.')
    await loadData()
  }

  const filteredClients = clients.filter(item =>
    [
      item.name,
      item.company_name,
      item.email,
      item.phone,
    ].some(value => value?.toLowerCase().includes(search.toLowerCase()))
  )

  const filteredDomains = domains.filter(item =>
    [
      item.domain_name,
      item.registrar,
      item.hosting_provider,
    ].some(value => value?.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <div className="wm-page">
      <header className="wm-header">
        <button className="wm-back" onClick={onBack}>
          <ArrowLeft size={17} />
          Website Manager
        </button>

        <div className="wm-heading">
          <span className="wm-eyebrow">WEBSITE MANAGEMENT</span>
          <h1>Klien & Domain</h1>
          <p>Kelola relasi klien, domain, hosting, dan SSL.</p>
        </div>

        <button className="wm-refresh" onClick={() => void loadData()}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </header>

      <div className="wma-tabs">
        <button
          className={tab === 'clients' ? 'active' : ''}
          onClick={() => {
            setTab('clients')
            setSearch('')
            setError('')
            setSuccess('')
          }}
        >
          <Users size={16} /> Klien ({clients.length})
        </button>
        <button
          className={tab === 'domains' ? 'active' : ''}
          onClick={() => {
            setTab('domains')
            setSearch('')
            setError('')
            setSuccess('')
          }}
        >
          <Globe size={16} /> Domain ({domains.length})
        </button>
      </div>

      {error && <div className="wm-alert error">{error}</div>}
      {success && <div className="wm-alert success">{success}</div>}

      <section className="wm-list-panel">
        <div className="wm-list-heading">
          <div>
            <h2>{tab === 'clients' ? 'Daftar klien' : 'Domain & hosting'}</h2>
            <p>
              {tab === 'clients'
                ? 'Informasi kontak pelanggan dan pemilik proyek.'
                : 'Data domain, provider, SSL, dan masa berlaku.'}
            </p>
          </div>

          <button
            className="wm-primary"
            onClick={() => tab === 'clients' ? openClient() : openDomain()}
          >
            <Plus size={17} />
            {tab === 'clients' ? 'Tambah klien' : 'Tambah domain'}
          </button>
        </div>

        {tab === 'domains' && websites.length === 0 && (
          <div className="wm-alert error">
            Belum ada website. Tambahkan website terlebih dahulu sebelum mendaftarkan domain.
          </div>
        )}

        <label className="wm-search">
          <Search size={17} />
          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder={tab === 'clients' ? 'Cari nama, perusahaan, email...' : 'Cari domain, registrar, hosting...'}
          />
        </label>

        {loading ? (
          <div className="wm-empty">
            <LoaderCircle className="wm-spin" size={22} />
            Memuat data...
          </div>
        ) : tab === 'clients' ? (
          filteredClients.length === 0 ? (
            <div className="wm-empty">
              <Users size={30} />
              <strong>Belum ada data klien</strong>
              <span>Tambahkan klien pertama untuk menghubungkannya dengan proyek website.</span>
            </div>
          ) : (
            <div className="wma-list">
              {filteredClients.map(item => (
                <article className="wma-card" key={item.id}>
                  <div className="wma-icon"><Users size={20} /></div>
                  <div className="wma-info">
                    <strong>{item.name}</strong>
                    <span>{item.company_name || 'Perusahaan belum diatur'}</span>
                    <small>{item.email || item.phone || 'Kontak belum tersedia'}</small>
                    <em className={`wma-status ${item.status}`}>{item.status}</em>
                  </div>
                  <div className="wma-actions">
                    <button onClick={() => openClient(item)} aria-label="Edit klien">
                      <Pencil size={15} />
                    </button>
                    <button className="danger" onClick={() => void deleteClient(item)} aria-label="Hapus klien">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : filteredDomains.length === 0 ? (
          <div className="wm-empty">
            <Globe size={30} />
            <strong>Belum ada data domain</strong>
            <span>Tambahkan domain untuk mulai mencatat masa berlaku dan SSL.</span>
          </div>
        ) : (
          <div className="wma-list">
            {filteredDomains.map(item => {
              const website = websites.find(site => site.id === item.website_id)
              const expired = item.expiry_date &&
                new Date(`${item.expiry_date}T23:59:59`).getTime() < Date.now()

              return (
                <article className="wma-card" key={item.id}>
                  <div className="wma-icon"><Globe size={20} /></div>
                  <div className="wma-info">
                    <strong>{item.domain_name}</strong>
                    <span>{website?.name || 'Website tidak ditemukan'}</span>
                    <small>
                      {item.registrar || 'Registrar belum diatur'} · {item.hosting_provider || 'Hosting belum diatur'}
                    </small>
                    <small>
                      Kedaluwarsa: {dateText(item.expiry_date)}
                    </small>
                    <div className="wma-badges">
                      <em className={`wma-status ${expired ? 'expired' : item.ssl_status}`}>
                        {expired ? 'Domain expired' : `SSL: ${item.ssl_status}`}
                      </em>
                      {item.auto_renew && <em className="wma-status active">Auto-renew</em>}
                    </div>
                    <small>
                      {money(Number(item.cost))} / {item.billing_cycle === 'yearly' ? 'tahun' : item.billing_cycle === 'monthly' ? 'bulan' : 'sekali'}
                    </small>
                  </div>
                  <div className="wma-actions">
                    <button onClick={() => openDomain(item)} aria-label="Edit domain">
                      <Pencil size={15} />
                    </button>
                    <button className="danger" onClick={() => void deleteDomain(item)} aria-label="Hapus domain">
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
          {tab === 'clients' ? (
            <form className="wm-modal" onSubmit={saveClient}>
              <div className="wm-modal-heading">
                <div>
                  <span className="wm-eyebrow">CLIENT RECORD</span>
                  <h2>{editingClient ? 'Edit klien' : 'Tambah klien'}</h2>
                </div>
                <button type="button" className="wm-close" onClick={() => setShowForm(false)}>
                  <X size={19} />
                </button>
              </div>

              <label>Nama klien *
                <input required value={clientForm.name} onChange={e => setClientForm(p => ({ ...p, name: e.target.value }))} placeholder="Nama lengkap klien"/>
              </label>
              <label>Nama perusahaan
                <input value={clientForm.company_name} onChange={e => setClientForm(p => ({ ...p, company_name: e.target.value }))} placeholder="Nama perusahaan"/>
              </label>
              <label>Email
                <input type="email" value={clientForm.email} onChange={e => setClientForm(p => ({ ...p, email: e.target.value }))} placeholder="email@domain.com"/>
              </label>
              <div className="wm-form-grid">
                <label>Nomor telepon
                  <input inputMode="tel" value={clientForm.phone} onChange={e => setClientForm(p => ({ ...p, phone: e.target.value }))} placeholder="08xxxxxxxxxx"/>
                </label>
                <label>WhatsApp
                  <input inputMode="tel" value={clientForm.whatsapp} onChange={e => setClientForm(p => ({ ...p, whatsapp: e.target.value }))} placeholder="08xxxxxxxxxx"/>
                </label>
              </div>
              <label>Alamat
                <textarea rows={2} value={clientForm.address} onChange={e => setClientForm(p => ({ ...p, address: e.target.value }))}/>
              </label>
              <label>Status
                <select value={clientForm.status} onChange={e => setClientForm(p => ({ ...p, status: e.target.value as Client['status'] }))}>
                  <option value="active">Aktif</option>
                  <option value="prospect">Prospek</option>
                  <option value="inactive">Tidak aktif</option>
                </select>
              </label>
              <label>Catatan
                <textarea rows={2} value={clientForm.notes} onChange={e => setClientForm(p => ({ ...p, notes: e.target.value }))}/>
              </label>

              {error && <div className="wm-alert error">{error}</div>}
              <div className="wm-modal-actions">
                <button type="button" className="wm-secondary" onClick={() => setShowForm(false)}>Batal</button>
                <button className="wm-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan klien'}</button>
              </div>
            </form>
          ) : (
            <form className="wm-modal" onSubmit={saveDomain}>
              <div className="wm-modal-heading">
                <div>
                  <span className="wm-eyebrow">DOMAIN RECORD</span>
                  <h2>{editingDomain ? 'Edit domain' : 'Tambah domain'}</h2>
                </div>
                <button type="button" className="wm-close" onClick={() => setShowForm(false)}>
                  <X size={19} />
                </button>
              </div>

              <label>Website terkait *
                <select required value={domainForm.website_id} onChange={e => setDomainForm(p => ({ ...p, website_id: e.target.value }))}>
                  <option value="">Pilih website</option>
                  {websites.map(site => <option key={site.id} value={site.id}>{site.name}</option>)}
                </select>
              </label>
              <label>Nama domain *
                <input required value={domainForm.domain_name} onChange={e => setDomainForm(p => ({ ...p, domain_name: e.target.value }))} placeholder="contoh.com"/>
              </label>
              <div className="wm-form-grid">
                <label>Registrar
                  <input value={domainForm.registrar} onChange={e => setDomainForm(p => ({ ...p, registrar: e.target.value }))} placeholder="Niagahoster, Cloudflare..."/>
                </label>
                <label>Provider hosting
                  <input value={domainForm.hosting_provider} onChange={e => setDomainForm(p => ({ ...p, hosting_provider: e.target.value }))} placeholder="Vercel, Hostinger..."/>
                </label>
              </div>
              <div className="wm-form-grid">
                <label>Tanggal registrasi
                  <input type="date" value={domainForm.registration_date} onChange={e => setDomainForm(p => ({ ...p, registration_date: e.target.value }))}/>
                </label>
                <label>Tanggal kedaluwarsa
                  <input type="date" value={domainForm.expiry_date} onChange={e => setDomainForm(p => ({ ...p, expiry_date: e.target.value }))}/>
                </label>
              </div>
              <label>Status SSL
                <select value={domainForm.ssl_status} onChange={e => setDomainForm(p => ({ ...p, ssl_status: e.target.value as Domain['ssl_status'] }))}>
                  <option value="unknown">Belum diperiksa</option>
                  <option value="active">Aktif</option>
                  <option value="expiring">Akan kedaluwarsa</option>
                  <option value="expired">Kedaluwarsa</option>
                </select>
              </label>
              <label>Tanggal kedaluwarsa SSL
                <input type="date" value={domainForm.ssl_expiry_date} onChange={e => setDomainForm(p => ({ ...p, ssl_expiry_date: e.target.value }))}/>
              </label>
              <div className="wm-form-grid">
                <label>Biaya (Rp)
                  <input type="number" min="0" inputMode="numeric" value={domainForm.cost} onChange={e => setDomainForm(p => ({ ...p, cost: e.target.value }))}/>
                </label>
                <label>Siklus pembayaran
                  <select value={domainForm.billing_cycle} onChange={e => setDomainForm(p => ({ ...p, billing_cycle: e.target.value as Domain['billing_cycle'] }))}>
                    <option value="yearly">Tahunan</option>
                    <option value="monthly">Bulanan</option>
                    <option value="one_time">Sekali bayar</option>
                  </select>
                </label>
              </div>
              <label className="wma-checkbox">
                <input type="checkbox" checked={domainForm.auto_renew} onChange={e => setDomainForm(p => ({ ...p, auto_renew: e.target.checked }))}/>
                Aktifkan auto-renew
              </label>
              <label>Catatan
                <textarea rows={2} value={domainForm.notes} onChange={e => setDomainForm(p => ({ ...p, notes: e.target.value }))}/>
              </label>

              <div className="wma-note">
                <ShieldCheck size={16}/>
                Data SSL dan auto-renew yang dimasukkan di sini adalah catatan manual. Pemeriksaan otomatis akan dibuat pada tahap monitoring.
              </div>

              {error && <div className="wm-alert error">{error}</div>}
              <div className="wm-modal-actions">
                <button type="button" className="wm-secondary" onClick={() => setShowForm(false)}>Batal</button>
                <button className="wm-primary" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan domain'}</button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  )
}