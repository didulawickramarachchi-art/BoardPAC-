import { useCallback, useEffect, useMemo, useState } from 'react'
import { Image, Pencil, Plus, RefreshCw, Search, Tags, Trash2, X } from 'lucide-react'
import { api, errorMessage } from '../../api/client'
import { loadImage, publicImageUrl, uploadFile } from '../../api/files'
import { collectionFrom } from '../../api/response'
import { EmptyState, ErrorState, LoadingState } from '../../components/AsyncState'
import { prepareCategoryPayload } from './adminPayloads'

const blankCategory = { name: '', displayName: '', displayOrder: '', imageUrl: '' }

export default function CategoriesPage({ canManage }) {
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState(null)
  const [form, setForm] = useState(blankCategory)
  const [file, setFile] = useState(null)
  const [saving, setSaving] = useState(false)
  const [imageSources, setImageSources] = useState({})
  const [preview, setPreview] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try { setCategories(collectionFrom((await api.get('/categories')).data)) }
    catch (err) { setError(errorMessage(err)) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!file) { setPreview(''); return undefined }
    const source = URL.createObjectURL(file)
    setPreview(source)
    return () => URL.revokeObjectURL(source)
  }, [file])

  useEffect(() => {
    let active = true
    const sources = []
    const urls = [...new Set(categories.map(category => category.imageUrl).filter(Boolean))]
    Promise.all(urls.map(async url => {
      try { const src = await loadImage(url); if (src) sources.push(src); return [url, src] }
      catch { return [url, publicImageUrl(url)] }
    })).then(entries => { if (active) setImageSources(current => ({ ...current, ...Object.fromEntries(entries) })) })
    return () => { active = false; sources.forEach(URL.revokeObjectURL) }
  }, [categories])

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return categories.filter(category => !query || `${category.name || ''} ${category.displayName || ''} ${category.displayOrder ?? ''}`.toLowerCase().includes(query))
  }, [categories, search])
  const startCreate = () => { setEditor({ mode: 'create' }); setForm(blankCategory); setFile(null); setError('') }
  const startEdit = category => {
    setEditor({ mode: 'edit', id: category.id })
    setForm({ name: category.name || '', displayName: category.displayName || '', displayOrder: category.displayOrder ?? '', imageUrl: category.imageUrl || '' })
    setFile(null); setError('')
  }
  const save = async event => {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const payload = await prepareCategoryPayload({ ...form, displayOrder: form.displayOrder === '' ? null : Number(form.displayOrder), imageFile: file }, uploadFile)
      if (editor.mode === 'edit') await api.put(`/categories/${editor.id}`, payload)
      else await api.post('/categories', payload)
      setEditor(null); setFile(null); setNotice('Category saved.'); await load()
    } catch (err) { setError(errorMessage(err)) }
    finally { setSaving(false) }
  }
  const remove = async category => {
    if (!window.confirm(`Delete category “${category.displayName || category.name}”?`)) return
    setError('')
    try { await api.delete(`/categories/${category.id}`); setNotice('Category deleted.'); await load() }
    catch (err) { setError(errorMessage(err)) }
  }
  const imageFor = url => {
    if (!url) return ''
    if (imageSources[url]) return imageSources[url]
    // Content uploads need the authenticated blob request above; a native img
    // request cannot send the session's bearer token.
    if (String(url).includes('/api/files/content/')) return ''
    return publicImageUrl(url)
  }

  return <div className="page categories-page">
    <div className="page-heading"><div><span className="breadcrumb">Home / Categories</span><h2>Categories</h2><p>Organize board content into clear business categories.</p></div>{canManage && <button className="primary" onClick={startCreate}><Plus /> Add category</button>}</div>
    {notice && <div className="alert success" role="status">{notice}<button className="text-button" onClick={() => setNotice('')}>Dismiss</button></div>}
    <section className="panel categories-panel">
      <div className="toolbar categories-toolbar"><label className="search"><Search /><input aria-label="Search categories" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search categories..." /></label><button className="icon-button bordered" aria-label="Refresh categories" title="Refresh" onClick={load}><RefreshCw /></button><span className="result-count">{visible.length} {visible.length === 1 ? 'category' : 'categories'}</span></div>
      {error && !editor && <ErrorState error={error} retry={load} />}
      {loading ? <LoadingState label="Loading categories…" /> : visible.length === 0 ? <EmptyState title={search ? 'No matching categories' : 'No categories yet'} description={search ? 'Try another search.' : 'Add a category to organize board content.'} /> : <div className="category-grid">{visible.map(category => <article className="category-card" key={category.id}>
        <div className="category-card-image">{imageFor(category.imageUrl) ? <img src={imageFor(category.imageUrl)} alt={category.displayName || category.name} onError={event => { event.currentTarget.style.display = 'none'; event.currentTarget.nextElementSibling?.classList.add('is-visible') }} /> : null}<div className={`category-image-placeholder${imageFor(category.imageUrl) ? '' : ' is-visible'}`}><Tags /><span>SLPA Board</span></div></div>
        <div className="category-card-content"><div className="category-card-title"><h3>{category.displayName || category.name}</h3><span className="category-order">Order {category.displayOrder ?? '—'}</span></div><p>{category.name}</p>
          {canManage && <div className="category-card-actions"><button className="secondary" onClick={() => startEdit(category)}><Pencil />Edit</button><button className="category-delete" onClick={() => remove(category)}><Trash2 />Delete</button></div>}
        </div>
      </article>)}</div>}
    </section>
    {editor && <div className="modal-layer" role="dialog" aria-modal="true" aria-label={editor.mode === 'edit' ? 'Edit category' : 'Add category'} onClick={() => !saving && setEditor(null)}><form className="modal category-editor" onSubmit={save} onClick={event => event.stopPropagation()}>
      <header className="modal-head"><div><span className="eyebrow">{editor.mode === 'edit' ? 'Update category' : 'New category'}</span><h2>{editor.mode === 'edit' ? 'Edit category' : 'Add category'}</h2></div><button type="button" className="icon-button" aria-label="Close" onClick={() => setEditor(null)}><X /></button></header>
      <div className="category-editor-fields"><label>Category name<input required maxLength="120" value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} /></label><label>Display name<input required maxLength="120" value={form.displayName} onChange={event => setForm(current => ({ ...current, displayName: event.target.value }))} /></label><label>Display order<input type="number" value={form.displayOrder} onChange={event => setForm(current => ({ ...current, displayOrder: event.target.value }))} /></label><label>Image URL<input type="url" placeholder="https://…" value={form.imageUrl} onChange={event => { setFile(null); setForm(current => ({ ...current, imageUrl: event.target.value })) }} /></label><label className="category-file-field">Upload photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => setFile(event.target.files?.[0] || null)} /><small>Choose an image to replace the current URL.</small></label>
        <div className="category-preview"><span>Image preview</span>{preview || imageFor(form.imageUrl) ? <img src={preview || imageFor(form.imageUrl)} alt="Category preview" onError={event => { event.currentTarget.style.display = 'none'; event.currentTarget.nextElementSibling?.classList.add('is-visible') }} /> : null}<div className={`category-image-placeholder${preview || imageFor(form.imageUrl) ? '' : ' is-visible'}`}><Image /><span>Category photo</span></div></div>
      </div>
      {error && <div className="alert error" role="alert">{error}</div>}
      <footer className="modal-actions"><button type="button" className="secondary" disabled={saving} onClick={() => setEditor(null)}>Cancel</button><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save category'}</button></footer>
    </form></div>}
  </div>
}
