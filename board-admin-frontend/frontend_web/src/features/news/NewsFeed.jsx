import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, Bookmark, Check, ChevronDown, ChevronUp, Heart, Link, MessageCircle, PartyPopper, Pencil, Plus, Share2, ThumbsUp, Trash2, X } from 'lucide-react'
import { api, errorMessage } from '../../api/client'
import { collectionFrom } from '../../api/response'
import { loadImage, publicImageUrl, uploadFile } from '../../api/files'
import { EmptyState, ErrorState, LoadingState } from '../../components/AsyncState'

const emptyForm = { title: '', content: '', badgeLabel: 'BOARD NEWS', imageUrls: [] }
const reactionOptions = [['LIKE', ThumbsUp], ['LOVE', Heart], ['CELEBRATE', PartyPopper]]

function NewsFeedCard({ item, image, onOpen, onReact, onManage, selectedReaction }) {
  const [saved, setSaved] = useState(false)
  const summary = item.content || ''
  const readingMinutes = Math.max(1, Math.ceil(summary.trim().split(/\s+/).filter(Boolean).length / 220))
  const publishedAt = item.createdAt ? new Date(item.createdAt) : null
  const share = async event => {
    event.stopPropagation()
    const url = `${window.location.origin}/dashboard#news-${item.id}`
    try {
      if (navigator.share) await navigator.share({ title: item.title, text: summary.slice(0, 180), url })
      else if (navigator.clipboard) await navigator.clipboard.writeText(url)
    } catch { /* Share sheet dismissed. */ }
  }

  return <article className="news-feed-card" aria-label={`News: ${item.title}`}>
    <button className="news-card-open" onClick={onOpen} aria-label={`Read ${item.title}`}>
      <div className="news-card-media">{image ? <img src={image} alt="" /> : <div className="news-image-placeholder">SLPA</div>}<span className="news-category">{item.badgeLabel || 'BOARD NEWS'}</span></div>
      <div className="news-card-body">
        <div className="news-card-meta"><span>{item.createdByName || 'SLPA Board'}</span><span>{publishedAt && !Number.isNaN(publishedAt.getTime()) ? publishedAt.toLocaleDateString() : 'Latest'} · {readingMinutes} min read</span></div>
        <h3>{item.title}</h3><p>{summary}</p>
        <span className="news-read-more">Read story <ArrowUpRight /></span>
      </div>
    </button>
    <footer className="news-card-actions">
      <button className={saved ? 'is-saved' : ''} aria-label={saved ? 'Remove bookmark' : 'Bookmark story'} title={saved ? 'Saved' : 'Save'} onClick={() => setSaved(value => !value)}>{saved ? <Check /> : <Bookmark />}</button>
      <button aria-label="Share story" title="Share" onClick={share}><Share2 /></button>
      <span className="news-card-action-spacer" />
      {reactionOptions.map(([type, Icon]) => <button className={selectedReaction === type ? 'is-reacted' : ''} aria-label={`React ${type.toLowerCase()}`} title={type} key={type} onClick={() => onReact(type)}><Icon />{item.reactionCounts?.[type] || 0}</button>)}
      {onManage}
    </footer>
  </article>
}

export default function NewsFeed({ canManage }) {
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [files, setFiles] = useState([])
  const [comment, setComment] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [imageSources, setImageSources] = useState({})
  const [selectedImage, setSelectedImage] = useState(null)
  const [selectedPost, setSelectedPost] = useState(null)
  const [savedPosts, setSavedPosts] = useState({})
  const [linkCopied, setLinkCopied] = useState(false)
  const load = useCallback(async () => { setLoading(true); setError(''); try { setItems(collectionFrom((await api.get('/news', { params: { limit: 50 } })).data)) } catch (err) { setError(errorMessage(err)) } finally { setLoading(false) } }, [])
  useEffect(() => { const timer = window.setTimeout(load, 300); return () => window.clearTimeout(timer) }, [load])
  useEffect(() => {
    let cancelled = false
    const objectUrls = []
    const urls = [...new Set(items.flatMap(item => [
      ...(item.imageUrls || []),
      ...(item.imageUrl ? [item.imageUrl] : []),
    ]))]
    Promise.all(urls.map(async url => {
      try {
        const src = await loadImage(url)
        if (src) objectUrls.push(src)
        return [url, src]
      } catch {
        return [url, publicImageUrl(url)]
      }
    })).then(entries => {
      if (!cancelled) setImageSources(current => ({ ...current, ...Object.fromEntries(entries) }))
    })
    return () => {
      cancelled = true
      objectUrls.forEach(URL.revokeObjectURL)
    }
  }, [items])
  useEffect(() => {
    if (!selectedImage && !selectedPost) return undefined
    const closeOnEscape = event => {
      if (event.key === 'Escape') {
        setSelectedImage(null)
        setSelectedPost(null)
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [selectedImage, selectedPost])
  const closeEditor = () => { setOpen(false); setEditing(null); setForm(emptyForm); setFiles([]) }
  const edit = item => { setEditing(item.id); setForm({ title: item.title, content: item.content, badgeLabel: item.badgeLabel || 'BOARD NEWS', imageUrls: item.imageUrls?.length ? item.imageUrls : item.imageUrl ? [item.imageUrl] : [] }); setFiles([]); setOpen(true) }
  const save = async event => { event.preventDefault(); if (form.imageUrls.length + files.length > 10) return setError('A news post can contain up to 10 images.'); setSaving(true); setError(''); try { const uploaded = await Promise.all(files.map(file => uploadFile({ file }))); const body = { ...form, imageUrls: [...form.imageUrls, ...uploaded] }; if (editing) await api.put(`/news/${editing}`, body); else await api.post('/news', body); closeEditor(); await load() } catch (err) { setError(errorMessage(err)) } finally { setSaving(false) } }
  const remove = async id => { if (!window.confirm('Delete this news post?')) return; try { await api.delete(`/news/${id}`); await load() } catch (err) { setError(errorMessage(err)) } }
  const react = async (id, reactionType) => { try { const { data } = await api.post(`/news/${id}/reactions`, { reactionType }); setItems(current => current.map(item => item.id === id ? data : item)) } catch (err) { setError(errorMessage(err)) } }
  const sendComment = async id => { const message = comment[id]?.trim(); if (!message) return; try { const { data } = await api.post(`/news/${id}/comments`, { message }); setItems(current => current.map(item => item.id === id ? data : item)); setComment(current => ({ ...current, [id]: '' })) } catch (err) { setError(errorMessage(err)) } }
  const move = async (index, direction) => { const target = index + direction; if (target < 0 || target >= items.length) return; const next = [...items]; [next[index], next[target]] = [next[target], next[index]]; setItems(next); try { await api.put('/news/order', { orderedIds: next.map(item => item.id) }) } catch (err) { setError(errorMessage(err)); await load() } }
  const removeExistingImage = imageUrl => setForm(current => ({ ...current, imageUrls: current.imageUrls.filter(value => value !== imageUrl) }))
  const postImages = item => item.imageUrls?.length ? item.imageUrls : item.imageUrl ? [item.imageUrl] : []
  const articleMinutes = item => Math.max(1, Math.ceil((item.content || '').trim().split(/\s+/).filter(Boolean).length / 220))
  const articleLink = item => `${window.location.origin}/dashboard#news-${item.id}`
  const shareArticle = async item => {
    try {
      if (navigator.share) await navigator.share({ title: item.title, text: (item.content || '').slice(0, 180), url: articleLink(item) })
      else await copyArticleLink(item)
    } catch { /* Share sheet dismissed. */ }
  }
  const copyArticleLink = async item => {
    try {
      await navigator.clipboard.writeText(articleLink(item))
      setLinkCopied(true)
      window.setTimeout(() => setLinkCopied(false), 1800)
    } catch { setError('Could not copy the article link.') }
  }
  const openImage = (event, item, imageUrl) => {
    event.stopPropagation()
    setSelectedImage({ src: imageSources[imageUrl] || publicImageUrl(imageUrl), alt: item.title })
  }
  const postControls = (item, index) => canManage && <div className="news-manage-actions" onClick={event => event.stopPropagation()}>
    <button className="icon-button" disabled={index === 0} aria-label="Move post up" onClick={() => move(index, -1)}><ChevronUp /></button>
    <button className="icon-button" disabled={index === items.length - 1} aria-label="Move post down" onClick={() => move(index, 1)}><ChevronDown /></button>
    <button className="icon-button" aria-label="Edit post" onClick={() => edit(item)}><Pencil /></button>
    <button className="icon-button" aria-label="Delete post" onClick={() => remove(item.id)}><Trash2 /></button>
  </div>
  const postImagesView = item => postImages(item).length > 0 && <div className="news-images">
    {postImages(item).map(imageUrl => <button className="news-image-button" key={imageUrl} aria-label="View image at full size" onClick={event => openImage(event, item, imageUrl)}>
      <img src={imageSources[imageUrl] || publicImageUrl(imageUrl)} alt={item.title} />
    </button>)}
  </div>
  const postActivity = item => <>
    <small>{item.createdByName || 'Board Secretary'} · {item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</small>
    <div className="news-actions">{reactionOptions.map(([type, Icon]) => <button onClick={() => react(item.id, type)} className={item.currentReaction === type ? 'selected' : ''} title={type} key={type}><Icon />{item.reactionCounts?.[type] || 0}</button>)}<span><MessageCircle />{item.comments?.length || 0}</span></div>
    {(item.comments || []).slice(-3).map(value => <p className="news-comment" key={value.id}><b>{value.userName || 'User'}</b> {value.message}</p>)}
    <div className="reply-compose"><input value={comment[item.id] || ''} onChange={event => setComment(current => ({ ...current, [item.id]: event.target.value }))} placeholder="Add a comment…" /><button className="secondary" onClick={() => sendComment(item.id)}>Post</button></div>
  </>
  return <section className="news-section">
    <div className="section-title"><div><h3>Board news</h3><p>Updates and conversations from your board.</p></div>{canManage && <button className="primary" onClick={() => open ? closeEditor() : setOpen(true)}>{open ? <X /> : <Plus />}{open ? 'Close editor' : 'Create news'}</button>}</div>
    {open && <form className="panel news-form" onSubmit={save}>
      <input required maxLength="300" placeholder="Title" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} />
      <input required maxLength="30" placeholder="Badge label" value={form.badgeLabel} onChange={event => setForm({ ...form, badgeLabel: event.target.value })} />
      <textarea required maxLength="100000" placeholder="News content" value={form.content} onChange={event => setForm({ ...form, content: event.target.value })} />
      <label>Images ({form.imageUrls.length + files.length}/10)<input type="file" multiple accept="image/*" onChange={event => setFiles(Array.from(event.target.files || []).slice(0, 10 - form.imageUrls.length))} /></label>
      {form.imageUrls.length > 0 && <div className="news-image-editor">{form.imageUrls.map(imageUrl => <span key={imageUrl}><img src={imageSources[imageUrl] || publicImageUrl(imageUrl)} alt="" /><button type="button" aria-label="Remove image" onClick={() => removeExistingImage(imageUrl)}><X /></button></span>)}</div>}
      <button className="primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Publish'}</button>
    </form>}
    {error && <ErrorState error={error} retry={load} />}
    {loading ? <LoadingState label="Loading board news…" /> : !items.length ? <EmptyState title="No board news" /> : <div className="news-grid">{items.map((item, index) => <NewsFeedCard key={item.id} item={item} image={imageSources[postImages(item)[0]] || (postImages(item)[0] ? publicImageUrl(postImages(item)[0]) : '')} onOpen={() => setSelectedPost(item)} onReact={type => react(item.id, type)} selectedReaction={item.currentReaction} onManage={postControls(item, index)} />)}</div>}
    {selectedPost && <div className="news-post-viewer" role="dialog" aria-modal="true" aria-label={`News article: ${selectedPost.title}`} onClick={() => setSelectedPost(null)}>
      <article className="news-article-modal" onClick={event => event.stopPropagation()}>
        <header className="news-article-toolbar"><div><span className="news-article-brand">SLPA BOARD NEWS</span><span className="news-article-category">{selectedPost.badgeLabel || 'BOARD NEWS'}</span></div><button className="news-article-close" aria-label="Close news article" onClick={() => setSelectedPost(null)}><X /></button></header>
        <div className="news-article-scroll">
          {postImages(selectedPost).length > 0 && <div className="news-article-featured">{postImagesView(selectedPost)}</div>}
          <div className="news-article-content">
            <span className="news-article-eyebrow">{selectedPost.badgeLabel || 'BOARD NEWS'}</span>
            <h1>{selectedPost.title}</h1>
            <p className="news-article-summary">{(selectedPost.content || '').split(/\n\s*\n/)[0]}</p>
            <div className="news-article-byline"><span className="news-publisher-mark">S</span><div><b>{selectedPost.createdByName || 'SLPA Board'}</b><small>{selectedPost.createdAt ? new Date(selectedPost.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : 'Latest update'} · {articleMinutes(selectedPost)} min read</small></div></div>
            <div className="news-article-actions"><button onClick={() => shareArticle(selectedPost)}><Share2 />Share</button><button onClick={() => copyArticleLink(selectedPost)}>{linkCopied ? <Check /> : <Link />}{linkCopied ? 'Link copied' : 'Copy link'}</button><button className={savedPosts[selectedPost.id] ? 'saved' : ''} onClick={() => setSavedPosts(current => ({ ...current, [selectedPost.id]: !current[selectedPost.id] }))}>{savedPosts[selectedPost.id] ? <Check /> : <Bookmark />}{savedPosts[selectedPost.id] ? 'Saved' : 'Save'}</button></div>
            <div className="news-article-body">{(selectedPost.content || '').split(/\n\s*\n/).map((paragraph, index) => paragraph.trim() && <p key={index}>{paragraph}</p>)}</div>
            <div className="news-article-engagement">{postActivity(selectedPost)}</div>
          </div>
        </div>
      </article>
    </div>}
    {selectedImage && <div className="news-image-viewer" role="dialog" aria-modal="true" aria-label="News photo" onClick={() => setSelectedImage(null)}><button className="news-image-viewer-close" aria-label="Close image" onClick={() => setSelectedImage(null)}><X /></button><img src={selectedImage.src} alt={selectedImage.alt} onClick={event => event.stopPropagation()} /></div>}
  </section>
}
