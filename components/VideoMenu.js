'use client'
import { useState } from 'react'
import { supabase } from '../lib/supabase'

export default function VideoMenu({ video, onUpdate, onDelete }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [caption, setCaption] = useState(video.caption || '')
  const [busy, setBusy] = useState(false)

  async function saveCaption() {
    setBusy(true)
    const { error } = await supabase
      .from('videos').update({ caption }).eq('id', video.id)
    setBusy(false)
    if (error) return alert('Gabim: ' + error.message)
    onUpdate && onUpdate({ ...video, caption })
    setEditing(false)
    setOpen(false)
  }

  async function togglePrivate() {
    const next = !video.is_private
    const { error } = await supabase
      .from('videos').update({ is_private: next }).eq('id', video.id)
    if (error) return alert('Gabim: ' + error.message)
    onUpdate && onUpdate({ ...video, is_private: next })
    setOpen(false)
  }

  async function removeVideo() {
    if (!confirm('Ta fshij këtë video përgjithmonë?')) return
    // fshi edhe skedarin nga storage (nëse gjendet)
    try {
      const part = video.url.split('/videos/')[1]
      if (part) await supabase.storage.from('videos').remove([decodeURIComponent(part.split('?')[0])])
    } catch (e) {}
    const { error } = await supabase.from('videos').delete().eq('id', video.id)
    if (error) return alert('Gabim: ' + error.message)
    onDelete && onDelete(video.id)
  }

  const btn = {
    display: 'block', width: '100%', textAlign: 'left',
    padding: '10px 14px', background: 'none', border: 'none',
    color: '#fff', fontSize: 14, cursor: 'pointer',
  }

  return (
    <>
      <button
        onClick={(e) => { e.stopPropagation(); e.preventDefault(); setOpen(!open) }}
        style={{
          position: 'absolute', top: 6, right: 6, zIndex: 20,
          background: 'rgba(0,0,0,.6)', color: '#fff', border: 'none',
          borderRadius: 999, width: 28, height: 28, fontSize: 18, lineHeight: '24px',
        }}
      >⋮</button>

      {open && (
        <div
          onClick={(e) => { e.stopPropagation(); e.preventDefault() }}
          style={{
            position: 'absolute', top: 38, right: 6, zIndex: 30,
            background: '#1b1830', borderRadius: 12, minWidth: 170,
            boxShadow: '0 6px 20px rgba(0,0,0,.6)', overflow: 'hidden',
          }}
        >
          {editing ? (
            <div style={{ padding: 10 }}>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={3}
                style={{ width: '100%', background: '#0e0c1a', color: '#fff', borderRadius: 8, padding: 8, border: '1px solid #333' }}
              />
              <button disabled={busy} onClick={saveCaption} style={{ ...btn, textAlign: 'center', color: '#ff5a7a' }}>
                {busy ? 'Duke ruajtur...' : 'Ruaj'}
              </button>
              <button onClick={() => setEditing(false)} style={{ ...btn, textAlign: 'center' }}>Anulo</button>
            </div>
          ) : (
            <>
              <button style={btn} onClick={() => setEditing(true)}>✏️ Edito përshkrimin</button>
              <button style={btn} onClick={togglePrivate}>
                {video.is_private ? '🌍 Bëje publik' : '🔒 Bëje privat'}
              </button>
              <button style={{ ...btn, color: '#ff4d4d' }} onClick={removeVideo}>🗑️ Fshije</button>
            </>
          )}
        </div>
      )}
    </>
  )
}
