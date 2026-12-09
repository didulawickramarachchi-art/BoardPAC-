import { useEffect, useState } from 'react'
import { Eye, KeyRound, LockKeyhole, MoreHorizontal, Pencil, Plus, Power, RefreshCw, Search, Trash2, UnlockKeyhole, X } from 'lucide-react'
import { api, errorMessage } from '../../api/client'
import { publicImageUrl } from '../../api/files'
import { accessProfilesForRole, prepareUserPayload } from './userPayloads'

const roles = ['ADMIN', 'SECRETARY', 'MEMBER']
const boardTypes = ['MEMBER', 'ORGANIZER', 'SUPPORT_TEAM']
const createFields = ['username', 'password', 'firstName', 'lastName', 'boardEmail', 'role', 'boardType', 'accessProfile']
const editFields = ['firstName', 'lastName', 'displayName', 'boardEmail', 'mobileNumber', 'jobTitle', 'profilePictureUrl', 'twoStepEnabled', 'role', 'boardType', 'accessProfile']
const label = value => value.replace(/([A-Z])/g, ' $1').replace(/^./, letter => letter.toUpperCase())

function UserForm({ mode, initial = {}, onClose, onSaved }) {
  const fields = mode === 'create' ? createFields : editFields
  const [form, setForm] = useState(() => Object.fromEntries(fields.map(key => [key, initial[key] ?? (key === 'twoStepEnabled' ? false : '')])))
  const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('')
    try { const payload=prepareUserPayload(form); mode === 'create' ? await api.post('/users', payload) : await api.put(`/users/${initial.id}`, payload); onSaved() }
    catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }
  const control = key => {
    if (key === 'twoStepEnabled') return <input type="checkbox" checked={Boolean(form[key])} onChange={event => setForm({ ...form, [key]: event.target.checked })} />
    const options = key === 'role' ? roles : key === 'boardType' ? boardTypes : key === 'accessProfile' ? accessProfilesForRole(form.role) : null
    if (options) return <select required value={form[key]} onChange={event => {const value=event.target.value;setForm(current=>({...current,[key]:value,...(key==='role'&&!accessProfilesForRole(value).includes(current.accessProfile)?{accessProfile:''}:{})}))}}><option value="">Select...</option>{options.map(option => <option key={option} value={option}>{option.replaceAll('_', ' ')}</option>)}</select>
    return <input type={key === 'password' ? 'password' : key.toLowerCase().includes('email') ? 'email' : 'text'} required={createFields.includes(key)} value={form[key]} onChange={event => setForm({ ...form, [key]: event.target.value })} />
  }
  return <div className="modal-backdrop"><section className="modal admin-modal" role="dialog" aria-modal="true"><div className="modal-head"><div><h3>{mode === 'create' ? 'Add user' : `Edit ${initial.username}`}</h3><p>{mode === 'create' ? 'Create the account first; profile details can be added afterward.' : 'Update account profile and access details.'}</p></div><button className="icon-button" onClick={onClose}><X /></button></div><form className="form-grid" onSubmit={submit}>{fields.map(key => <label key={key}>{label(key)}{control(key)}</label>)}{error && <div className="alert error full">{error}</div>}<div className="form-actions full"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button className="primary" disabled={busy}>{busy ? 'Saving...' : 'Save user'}</button></div></form></section></div>
}

export default function UsersPage() {
  const [rows, setRows] = useState([]); const [page, setPage] = useState(0); const [totalPages, setTotalPages] = useState(0)
  const [search, setSearch] = useState(''); const [query, setQuery] = useState(''); const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [notice, setNotice] = useState(''); const [modal, setModal] = useState(null)
  const [actionUserId, setActionUserId] = useState(null)
  const [actionMenuPosition, setActionMenuPosition] = useState(null)
  useEffect(() => {
    if (actionUserId == null) return undefined
    const closeOnOutsideClick = event => {
      if (!event.target.closest('.user-more-wrap, .user-action-menu')) {
        setActionUserId(null)
        setActionMenuPosition(null)
      }
    }
    const closeOnEscape = event => {
      if (event.key === 'Escape') {
        setActionUserId(null)
        setActionMenuPosition(null)
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [actionUserId])
  const load = async () => { setLoading(true); setError(''); try { const { data } = await api.get('/users/paged', { params: { page, size: 10, search: query || undefined, status: status || undefined } }); setRows(data.content || []); setTotalPages(data.totalPages || 0) } catch (err) { setError(errorMessage(err)) } finally { setLoading(false) } }
  useEffect(() => { load() }, [page, query, status])
  const run = async (path, message) => { setError(''); try { await api.put(path); setNotice(message); await load() } catch (err) { setError(errorMessage(err)) } }
  const remove = async user => { if (window.prompt(`Type ${user.username} to permanently delete this account.`) !== user.username) return; try { await api.delete(`/users/${user.id}`); setNotice('User deleted.'); await load() } catch (err) { setError(errorMessage(err)) } }
  const details = async user => { try { setModal({ mode: 'detail', user: (await api.get(`/users/${user.id}`)).data }) } catch (err) { setError(errorMessage(err)) } }
  const toggleUserActions = (event, userId) => {
    if (actionUserId === userId) { setActionUserId(null); setActionMenuPosition(null); return }
    const bounds = event.currentTarget.getBoundingClientRect()
    const menuHeight = 250
    const top = bounds.bottom + menuHeight > window.innerHeight - 12 ? Math.max(12, bounds.top - menuHeight - 6) : bounds.bottom + 6
    const left = Math.min(Math.max(12, bounds.right - 190), window.innerWidth - 202)
    setActionMenuPosition({ top, left })
    setActionUserId(userId)
  }
  return <div className="page"><div className="page-heading"><div><span className="breadcrumb">Home / Users</span><h2>Users</h2><p>Manage accounts, access profiles, status, and security.</p></div><button className="primary" onClick={() => setModal({ mode: 'create' })}><Plus /> Add user</button></div>
    {notice && <div className="alert success">{notice}</div>}{error && <div className="alert error">{error}</div>}
    <section className="panel users-panel"><form className="toolbar users-toolbar" onSubmit={event => { event.preventDefault(); setPage(0); setQuery(search.trim()) }}><label className="search"><Search /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search users..." /></label><select value={status} onChange={event => { setPage(0); setStatus(event.target.value) }}><option value="">All statuses</option>{['ACTIVE','DEACTIVATED','LOCKED','DELETED'].map(value => <option key={value} value={value}>{value}</option>)}</select><button className="secondary">Search</button><button type="button" className="icon-button bordered" aria-label="Refresh users" onClick={load}><RefreshCw /></button></form>
      <div className="users-table-wrap"><table className="users-table"><thead><tr><th>Username</th><th>Name</th><th>Email</th><th>Role</th><th>Profile</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map(user => { const userLabel = user.displayName || user.username || 'User'; const initials = userLabel.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase(); return <tr key={user.id}><td data-label="Username"><div className="users-identity"><span className="users-avatar" aria-hidden="true">{initials}{user.profilePictureUrl && <img src={publicImageUrl(user.profilePictureUrl)} alt="" onError={event => { event.currentTarget.style.display = 'none' }} />}</span><b>{user.username}</b></div></td><td data-label="Name">{user.displayName || `${user.firstName || ''} ${user.lastName || ''}`}</td><td data-label="Email">{user.boardEmail}</td><td data-label="Role">{user.role}</td><td data-label="Profile">{user.accessProfile?.replaceAll('_',' ')}</td><td data-label="Status"><span className={`badge ${String(user.status).toLowerCase()}`}>{user.status}</span></td><td data-label="Actions"><div className="users-row-actions"><button className="user-action-button" title={`View ${user.username}`} aria-label={`View ${user.username}`} onClick={() => details(user)}><Eye /><span>View</span></button><button className="user-action-button" title={`Edit ${user.username}`} aria-label={`Edit ${user.username}`} onClick={() => setModal({ mode: 'edit', user })}><Pencil /><span>Edit</span></button><div className="user-more-wrap"><button className="user-action-button user-more-button" aria-label={`More actions for ${user.username}`} aria-expanded={actionUserId === user.id} onClick={event => toggleUserActions(event, user.id)}><MoreHorizontal /><span>More</span></button>{actionUserId === user.id && <div className="user-action-menu" style={actionMenuPosition || undefined} role="group" aria-label={`Actions for ${user.username}`}><button onClick={() => { setActionUserId(null); setActionMenuPosition(null); run(`/users/${user.id}/activate`, 'User activated.') }}><Power />Activate</button><button onClick={() => { setActionUserId(null); setActionMenuPosition(null); run(`/users/${user.id}/deactivate`, 'User deactivated.') }}><Power />Deactivate</button><button onClick={() => { setActionUserId(null); setActionMenuPosition(null); run(`/users/${user.id}/lock`, 'User locked.') }}><LockKeyhole />Lock</button><button onClick={() => { setActionUserId(null); setActionMenuPosition(null); run(`/users/${user.id}/unlock`, 'User unlocked.') }}><UnlockKeyhole />Unlock</button><button onClick={() => { setActionUserId(null); setActionMenuPosition(null); window.confirm('Email this user a password reset link?') && run(`/users/${user.id}/reset-password`, 'Password reset link sent.') }}><KeyRound />Reset password</button><button className="danger-action" onClick={() => { setActionUserId(null); setActionMenuPosition(null); remove(user) }}><Trash2 />Delete</button></div>}</div></div></td></tr> })}</tbody></table></div>
      {loading && <div className="state compact"><span className="spinner" /></div>}{!loading && rows.length === 0 && <div className="state compact"><h3>No users found</h3></div>}<div className="pagination"><button className="secondary" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Previous</button><span>Page {page + 1} of {Math.max(totalPages, 1)}</span><button className="secondary" disabled={page + 1 >= totalPages} onClick={() => setPage(value => value + 1)}>Next</button></div>
    </section>
    {modal?.mode === 'detail' && <div className="modal-backdrop"><section className="modal admin-modal"><div className="modal-head"><h3>{modal.user.displayName || modal.user.username}</h3><button className="icon-button" onClick={() => setModal(null)}><X /></button></div><dl className="detail-grid">{Object.entries(modal.user).filter(([, value]) => value != null && typeof value !== 'object').map(([key,value]) => <div key={key}><dt>{label(key)}</dt><dd>{typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value)}</dd></div>)}</dl></section></div>}
    {['create','edit'].includes(modal?.mode) && <UserForm mode={modal.mode} initial={modal.user} onClose={() => setModal(null)} onSaved={() => { setModal(null); setNotice('User saved.'); load() }} />}
  </div>
}
