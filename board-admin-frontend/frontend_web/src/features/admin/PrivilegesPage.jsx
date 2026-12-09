import { useCallback, useEffect, useMemo, useState } from 'react'
import { KeyRound, Plus, RefreshCw, Search, ShieldCheck, Trash2, UserRound, X } from 'lucide-react'
import { api, errorMessage } from '../../api/client'
import { collectionFrom } from '../../api/response'
import { EmptyState, ErrorState, LoadingState } from '../../components/AsyncState'

const blankForm = { categoryId: '', subcategoryId: '', userId: '', assignedRole: 'MEMBER', displaySequence: '' }

export default function PrivilegesPage() {
  const [categories, setCategories] = useState([])
  const [subcategories, setSubcategories] = useState([])
  const [privileges, setPrivileges] = useState([])
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState(false)
  const [form, setForm] = useState(blankForm)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [categoryResult, subcategoryResult, privilegeResult, userResult] = await Promise.all([
        api.get('/categories'), api.get('/subcategories'), api.get('/privileges'), api.get('/users'),
      ])
      setCategories(collectionFrom(categoryResult.data))
      setSubcategories(collectionFrom(subcategoryResult.data))
      setPrivileges(collectionFrom(privilegeResult.data))
      setUsers(collectionFrom(userResult.data))
    } catch (err) { setError(errorMessage(err)) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const filteredGroups = useMemo(() => {
    const query = search.trim().toLowerCase()
    return categories.map(category => ({
      category,
      subcategories: subcategories.filter(subcategory => Number(subcategory.categoryId) === Number(category.id)).map(subcategory => {
        const grants = privileges.filter(privilege => Number(privilege.subcategoryId) === Number(subcategory.id))
        const categoryMatch = `${category.name || ''} ${category.displayName || ''}`.toLowerCase().includes(query)
        const subcategoryMatch = `${subcategory.name || ''} ${subcategory.displayName || ''}`.toLowerCase().includes(query)
        const visibleGrants = !query || categoryMatch || subcategoryMatch ? grants : grants.filter(grant => `${grant.username || ''} ${grant.assignedRole || ''}`.toLowerCase().includes(query))
        return { subcategory, grants: visibleGrants, matches: !query || categoryMatch || subcategoryMatch || visibleGrants.length > 0 }
      }).filter(group => group.matches),
    })).filter(group => group.subcategories.length > 0)
  }, [categories, privileges, search, subcategories])

  const availableSubcategories = subcategories.filter(item => Number(item.categoryId) === Number(form.categoryId))
  const availableUsers = users.filter(user => String(user.status || '').toUpperCase() === 'ACTIVE' && String(user.role || '').toUpperCase() === 'MEMBER')
  const openCreate = (categoryId = '', subcategoryId = '') => {
    setForm({ ...blankForm, categoryId: categoryId ? String(categoryId) : '', subcategoryId: subcategoryId ? String(subcategoryId) : '' })
    setError(''); setEditor(true)
  }
  const save = async event => {
    event.preventDefault(); setSaving(true); setError('')
    try {
      await api.post('/privileges', {
        userId: Number(form.userId), subcategoryId: Number(form.subcategoryId), assignedRole: form.assignedRole,
        displaySequence: form.displaySequence === '' ? null : Number(form.displaySequence),
      })
      setEditor(false); setNotice('Privilege assigned.'); await load()
    } catch (err) { setError(errorMessage(err)) }
    finally { setSaving(false) }
  }
  const remove = async (grant, subcategory) => {
    if (!window.confirm(`Remove ${grant.username}'s privilege for ${subcategory.displayName || subcategory.name}?`)) return
    setError('')
    try {
      await api.delete('/privileges', { params: { userId: grant.userId, subcategoryId: grant.subcategoryId } })
      setNotice('Privilege removed.'); await load()
    } catch (err) { setError(errorMessage(err)) }
  }

  return <div className="page privileges-page">
    <div className="page-heading"><div><span className="breadcrumb">Home / Privileges</span><h2>Privileges</h2><p>Review each user’s access within its category and subcategory.</p></div><button className="primary" onClick={() => openCreate()}><Plus />Assign privilege</button></div>
    {notice && <div className="alert success" role="status">{notice}<button className="text-button" onClick={() => setNotice('')}>Dismiss</button></div>}
    <section className="panel privileges-panel">
      <div className="toolbar privileges-toolbar"><label className="search"><Search /><input aria-label="Search privileges" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search categories, subcategories, or users..." /></label><button className="icon-button bordered" aria-label="Refresh privileges" title="Refresh" onClick={load}><RefreshCw /></button><span className="result-count">{privileges.length} assignments</span></div>
      {error && !editor && <ErrorState error={error} retry={load} />}
      {loading ? <LoadingState label="Loading privileges…" /> : filteredGroups.length === 0 ? <EmptyState title={search ? 'No matching privileges' : 'No categories yet'} description={search ? 'Try another search.' : 'Categories and their access assignments will appear here.'} /> : <div className="privilege-category-list">{filteredGroups.map(({ category, subcategories: childGroups }) => <section className="privilege-category" key={category.id}>
        <header className="privilege-category-heading"><span className="privilege-category-icon"><KeyRound /></span><div><small>Category</small><h3>{category.displayName || category.name}</h3></div><span className="privilege-count">{childGroups.reduce((total, group) => total + group.grants.length, 0)} users</span></header>
        <div className="privilege-subcategory-list">{childGroups.map(({ subcategory, grants }) => <section className="privilege-subcategory" key={subcategory.id}>
          <header className="privilege-subcategory-heading"><div className="privilege-subcategory-name"><ShieldCheck /><div><small>Subcategory</small><h4>{subcategory.displayName || subcategory.name}</h4></div></div><span className="privilege-count">{grants.length} assigned</span><button className="secondary privilege-assign-button" onClick={() => openCreate(category.id, subcategory.id)}><Plus />Assign user</button></header>
          {grants.length ? <div className="privilege-user-grid">{grants.map(grant => <article className="privilege-user-card" key={`${grant.userId}-${grant.subcategoryId}`}><span className="privilege-user-avatar"><UserRound /></span><div className="privilege-user-info"><b>{grant.username}</b><span>{grant.assignedRole?.replaceAll('_', ' ') || 'MEMBER'}</span></div><button className="privilege-remove" aria-label={`Remove ${grant.username} privilege`} title="Remove privilege" onClick={() => remove(grant, subcategory)}><Trash2 /></button></article>)}</div> : <p className="privilege-no-users">No users assigned to this subcategory yet.</p>}
        </section>)}</div>
      </section>)}</div>}
    </section>
    {editor && <div className="modal-layer" role="dialog" aria-modal="true" aria-label="Assign privilege" onClick={() => !saving && setEditor(false)}><form className="modal privilege-editor" onSubmit={save} onClick={event => event.stopPropagation()}>
      <header className="modal-head"><div><span className="eyebrow">Access management</span><h2>Assign privilege</h2><p>Choose a member and the subcategory they can access.</p></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setEditor(false)}><X /></button></header>
      <div className="privilege-editor-fields"><label>Category<select required value={form.categoryId} onChange={event => setForm(current => ({ ...current, categoryId: event.target.value, subcategoryId: '' }))}><option value="">Select category…</option>{categories.map(category => <option key={category.id} value={category.id}>{category.displayName || category.name}</option>)}</select></label><label>Subcategory<select required disabled={!form.categoryId} value={form.subcategoryId} onChange={event => setForm(current => ({ ...current, subcategoryId: event.target.value }))}><option value="">Select subcategory…</option>{availableSubcategories.map(item => <option key={item.id} value={item.id}>{item.displayName || item.name}</option>)}</select></label><label>Member<select required value={form.userId} onChange={event => setForm(current => ({ ...current, userId: event.target.value }))}><option value="">Select member…</option>{availableUsers.map(user => <option key={user.id} value={user.id}>{user.displayName || user.username} ({user.username})</option>)}</select></label><label>Privilege role<select required value={form.assignedRole} onChange={event => setForm(current => ({ ...current, assignedRole: event.target.value }))}>{['MEMBER','SECRETARY','VIEW_ONLY','COMMENT_ONLY'].map(role => <option key={role} value={role}>{role.replaceAll('_', ' ')}</option>)}</select></label><label>Display sequence<input type="number" value={form.displaySequence} onChange={event => setForm(current => ({ ...current, displaySequence: event.target.value }))} /></label></div>
      {error && <div className="alert error" role="alert">{error}</div>}
      <footer className="modal-actions"><button type="button" className="secondary" disabled={saving} onClick={() => setEditor(false)}>Cancel</button><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Assign privilege'}</button></footer>
    </form></div>}
  </div>
}
