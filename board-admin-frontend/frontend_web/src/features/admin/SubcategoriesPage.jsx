import { useCallback, useEffect, useMemo, useState } from 'react'
import { Layers, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react'
import { api, errorMessage } from '../../api/client'
import { loadImage, publicImageUrl } from '../../api/files'
import { collectionFrom } from '../../api/response'
import { EmptyState, ErrorState, LoadingState } from '../../components/AsyncState'

const blankForm = { categoryId: '', name: '', displayName: '', displayOrder: '' }

export default function SubcategoriesPage({ canManage }) {
  const [categories, setCategories] = useState([])
  const [subcategories, setSubcategories] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState(null)
  const [form, setForm] = useState(blankForm)
  const [saving, setSaving] = useState(false)
  const [categoryImages, setCategoryImages] = useState({})

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [categoryResult, subcategoryResult] = await Promise.all([api.get('/categories'), api.get('/subcategories')])
      setCategories(collectionFrom(categoryResult.data))
      setSubcategories(collectionFrom(subcategoryResult.data))
    } catch (err) { setError(errorMessage(err)) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    let active = true
    const objectUrls = []
    const urls = [...new Set(categories.map(category => category.imageUrl).filter(Boolean))]
    Promise.all(urls.map(async url => {
      try { const src = await loadImage(url); if (src) objectUrls.push(src); return [url, src] }
      catch { return [url, String(url).includes('/api/files/content/') ? '' : publicImageUrl(url)] }
    })).then(entries => { if (active) setCategoryImages(current => ({ ...current, ...Object.fromEntries(entries) })) })
    return () => { active = false; objectUrls.forEach(URL.revokeObjectURL) }
  }, [categories])

  const grouped = useMemo(() => {
    const query = search.trim().toLowerCase()
    return categories.map(category => {
      const children = subcategories.filter(item => Number(item.categoryId) === Number(category.id))
      const matchingChildren = query ? children.filter(item => `${item.name || ''} ${item.displayName || ''} ${item.displayOrder ?? ''}`.toLowerCase().includes(query)) : children
      const categoryMatches = `${category.name || ''} ${category.displayName || ''}`.toLowerCase().includes(query)
      return { category, children: categoryMatches ? children : matchingChildren, categoryMatches }
    }).filter(group => !query || group.categoryMatches || group.children.length > 0)
  }, [categories, search, subcategories])

  const openCreate = categoryId => { setEditor({ mode: 'create' }); setForm({ ...blankForm, categoryId: categoryId || '' }); setError('') }
  const openEdit = item => { setEditor({ mode: 'edit', id: item.id }); setForm({ categoryId: item.categoryId ?? '', name: item.name || '', displayName: item.displayName || '', displayOrder: item.displayOrder ?? '' }); setError('') }
  const save = async event => {
    event.preventDefault(); setSaving(true); setError('')
    const payload = { ...form, categoryId: Number(form.categoryId), displayOrder: form.displayOrder === '' ? null : Number(form.displayOrder) }
    try {
      if (editor.mode === 'edit') await api.put(`/subcategories/${editor.id}`, payload)
      else await api.post('/subcategories', payload)
      setEditor(null); setNotice('Subcategory saved.'); await load()
    } catch (err) { setError(errorMessage(err)) }
    finally { setSaving(false) }
  }
  const remove = async item => {
    if (!window.confirm(`Delete subcategory “${item.displayName || item.name}”?`)) return
    setError('')
    try { await api.delete(`/subcategories/${item.id}`); setNotice('Subcategory deleted.'); await load() }
    catch (err) { setError(errorMessage(err)) }
  }
  const imageFor = category => categoryImages[category.imageUrl] || (String(category.imageUrl || '').includes('/api/files/content/') ? '' : publicImageUrl(category.imageUrl))

  return <div className="page subcategories-page">
    <div className="page-heading"><div><span className="breadcrumb">Home / Subcategories</span><h2>Subcategories</h2><p>Browse every subcategory under its parent category.</p></div>{canManage && <button className="primary" onClick={() => openCreate()}><Plus />Add subcategory</button>}</div>
    {notice && <div className="alert success" role="status">{notice}<button className="text-button" onClick={() => setNotice('')}>Dismiss</button></div>}
    <section className="panel subcategories-panel">
      <div className="toolbar categories-toolbar"><label className="search"><Search /><input aria-label="Search subcategories" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search subcategories..." /></label><button className="icon-button bordered" aria-label="Refresh subcategories" title="Refresh" onClick={load}><RefreshCw /></button><span className="result-count">{subcategories.filter(item => !search.trim() || `${item.name || ''} ${item.displayName || ''} ${item.categoryName || ''}`.toLowerCase().includes(search.trim().toLowerCase())).length} subcategories</span></div>
      {error && !editor && <ErrorState error={error} retry={load} />}
      {loading ? <LoadingState label="Loading subcategories…" /> : grouped.length === 0 ? <EmptyState title={search ? 'No matching subcategories' : 'No categories yet'} description={search ? 'Try another search term.' : 'Add a category before creating subcategories.'} /> : <div className="subcategory-groups">{grouped.map(({ category, children, categoryMatches }) => <section className="subcategory-group" key={category.id}>
        <header className="subcategory-group-header"><div className="subcategory-parent-image">{imageFor(category) ? <img src={imageFor(category)} alt="" onError={event => { event.currentTarget.style.display = 'none'; event.currentTarget.nextElementSibling?.classList.add('is-visible') }} /> : null}<span className={`subcategory-image-fallback${imageFor(category) ? '' : ' is-visible'}`}><Layers /></span></div><div className="subcategory-parent-title"><span>Category</span><h3>{category.displayName || category.name}</h3><small>{category.name}</small></div>{canManage && <button className="secondary subcategory-add-button" onClick={() => openCreate(category.id)}><Plus />Add subcategory</button>}</header>
        {children.length ? <div className="subcategory-card-grid">{children.map(item => <article className="subcategory-card" key={item.id}><div className="subcategory-card-icon"><Layers /></div><div className="subcategory-card-copy"><h4>{item.displayName || item.name}</h4><p>{item.name}</p><span>Display order {item.displayOrder ?? '—'}</span></div>{canManage && <div className="subcategory-card-actions"><button className="icon-button" aria-label={`Edit ${item.displayName || item.name}`} title="Edit" onClick={() => openEdit(item)}><Pencil /></button><button className="icon-button subcategory-delete-button" aria-label={`Delete ${item.displayName || item.name}`} title="Delete" onClick={() => remove(item)}><Trash2 /></button></div>}</article>)}</div> : <div className="subcategory-empty">{categoryMatches && search ? 'No subcategories match this search in this category.' : 'No subcategories in this category yet.'}</div>}
      </section>)}</div>}
    </section>
    {editor && <div className="modal-layer" role="dialog" aria-modal="true" aria-label={editor.mode === 'edit' ? 'Edit subcategory' : 'Add subcategory'} onClick={() => !saving && setEditor(null)}><form className="modal subcategory-editor" onSubmit={save} onClick={event => event.stopPropagation()}>
      <header className="modal-head"><div><span className="eyebrow">{editor.mode === 'edit' ? 'Update subcategory' : 'New subcategory'}</span><h2>{editor.mode === 'edit' ? 'Edit subcategory' : 'Add subcategory'}</h2></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setEditor(null)}><X /></button></header>
      <div className="subcategory-editor-fields"><label>Parent category<select required value={form.categoryId} onChange={event => setForm(current => ({ ...current, categoryId: event.target.value }))}><option value="">Select category…</option>{categories.map(category => <option key={category.id} value={category.id}>{category.displayName || category.name}</option>)}</select></label><label>Subcategory name<input required maxLength="120" value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} /></label><label>Display name<input required maxLength="120" value={form.displayName} onChange={event => setForm(current => ({ ...current, displayName: event.target.value }))} /></label><label>Display order<input type="number" value={form.displayOrder} onChange={event => setForm(current => ({ ...current, displayOrder: event.target.value }))} /></label></div>
      {error && <div className="alert error" role="alert">{error}</div>}
      <footer className="modal-actions"><button type="button" className="secondary" disabled={saving} onClick={() => setEditor(null)}>Cancel</button><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save subcategory'}</button></footer>
    </form></div>}
  </div>
}
