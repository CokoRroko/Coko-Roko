'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import useUser from '@/lib/useUser';
import ProfileVideoViewer from '@/components/ProfileVideoViewer';
import VideoMenu from '@/components/VideoMenu';

const fmt = (n) => {
  n = Number(n) || 0;
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace('.0', '') + 'K';
  return String(n);
};

const likesOf = (v) => v.likes?.[0]?.count ?? 0;

export default function Profile() {
  const { id: pid } = useParams();
  const me = useUser();
  const id = pid === 'me' ? me?.id : pid;

  const [p, setP] = useState(null);
  const [vs, setVs] = useState([]);
  const [c, setC] = useState({ f: 0, g: 0 });
  const [fol, setFol] = useState(false);
  const [ed, setEd] = useState(false);
  const [form, setForm] = useState({});
  const [missing, setMissing] = useState(false);
  const [openIndex, setOpenIndex] = useState(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const isMe = me?.id === id;

  async function load() {
    // Videot private i shikon vetëm pronari
    let videosQuery = supabase
      .from('videos')
      .select('*,likes(count)')
      .eq('user_id', id)
      .order('created_at', { ascending: false });

    if (me?.id !== id) {
      videosQuery = videosQuery.eq('is_private', false);
    }

    const [a, b, f1, f2] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', id).single(),
      videosQuery,
      supabase
        .from('follows')
        .select('*', { count: 'exact', head: true })
        .eq('following_id', id),
      supabase
        .from('follows')
        .select('*', { count: 'exact', head: true })
        .eq('follower_id', id),
    ]);

    if (!a.data) {
      setMissing(true);
      return;
    }
    setMissing(false);
    setP(a.data);
    setForm(a.data);
    setVs(b.data || []);
    setC({ f: f1.count || 0, g: f2.count || 0 });

    if (me && me.id !== id) {
      const { data } = await supabase
        .from('follows')
        .select('*')
        .match({ follower_id: me.id, following_id: id });
      setFol(!!data?.length);
    }
  }

  useEffect(() => {
    if (pid === 'me' && me === null) location.href = '/login';
    if (id) load();
  }, [id, me]);

  async function follow() {
    if (!me) return (location.href = '/login');
    const k = { follower_id: me.id, following_id: id };
    const was = fol;

    // Ndryshim i menjëhershëm në ekran
    setFol(!was);
    setC((x) => ({ ...x, f: Math.max(0, x.f + (was ? -1 : 1)) }));

    const { error } = was
      ? await supabase.from('follows').delete().match(k)
      : await supabase.from('follows').insert(k);

    if (error) {
      setFol(was);
      setC((x) => ({ ...x, f: Math.max(0, x.f + (was ? 1 : -1)) }));
    }
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setErr('');

    // Username: pa @, shkronja të vogla, 3-20 karaktere
    const clean = (form.username || '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '');

    if (!/^[a-z0-9_.]{3,20}$/.test(clean)) {
      setErr('Username: 3-20 shkronja, numra, _ ose . (pa hapësira)');
      setSaving(false);
      return;
    }

    try {
      let avatar_url = form.avatar_url;

      if (form.file) {
        const path = `${me.id}/avatar-${Date.now()}`;
        const { error: upErr } = await supabase.storage
          .from('avatars')
          .upload(path, form.file);
        if (upErr) throw upErr;
        avatar_url = supabase.storage.from('avatars').getPublicUrl(path).data
          .publicUrl;
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          display_name: (form.display_name || '').trim(),
          username: clean,
          bio: form.bio,
          avatar_url,
        })
        .eq('id', id);

      if (error) {
        if (error.code === '23505') {
          setErr('Ky username është i zënë, zgjidh një tjetër.');
        } else {
          setErr('Nuk u ruajt. Provo përsëri.');
        }
        setSaving(false);
        return;
      }

      setEd(false);
      load();
    } catch (e2) {
      setErr('Nuk u ruajt. Provo përsëri.');
    }
    setSaving(false);
  }

  if (missing) return <p className="p-8 text-white/50">Ky profil nuk u gjet.</p>;
  if (!p) return <p className="p-8 text-white/50">Po ngarkohet...</p>;

  const totalLikes = vs.reduce((s, v) => s + likesOf(v), 0);

  return (
    <div className="p-4 pb-24">
      <div className="flex flex-col items-center gap-2 pt-4">
        <img
          src={p.avatar_url || '/avatar.svg'}
          alt=""
          className="w-24 h-24 rounded-full bg-gradient-to-br from-violet to-brand object-cover"
        />
        <h1 className="text-xl font-bold">{p.display_name || p.username}</h1>
        <p className="text-white/60 text-sm -mt-1">@{p.username}</p>
        <p className="text-white/70 text-sm text-center">{p.bio}</p>

        <div className="flex gap-6 text-center text-sm">
          <div>
            <b>{fmt(c.g)}</b>
            <br />
            Ndjek
          </div>
          <div>
            <b>{fmt(c.f)}</b>
            <br />
            Ndjekës
          </div>
          <div>
            <b>{fmt(totalLikes)}</b>
            <br />
            Pëlqime
          </div>
        </div>

        {isMe ? (
          <div className="flex gap-2">
            <button className="btn" onClick={() => setEd(!ed)}>
              Ndrysho profilin
            </button>
            <button
              className="rounded-full px-5 py-2 bg-card"
              onClick={async () => {
                await supabase.auth.signOut();
                location.href = '/login';
              }}
            >
              Dil
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <button className="btn" onClick={follow}>
              {fol ? 'Unfollow' : 'Follow'}
            </button>
            <Link
              href={`/chat/${id}`}
              className="rounded-full px-5 py-2 bg-card"
            >
              Mesazh
            </Link>
          </div>
        )}
      </div>

      {ed && (
        <form onSubmit={save} className="space-y-3 my-4">
          <input
            className="inp"
            placeholder="Emri (mund ta vësh si të duash)"
            value={form.display_name || ''}
            onChange={(e) => setForm({ ...form, display_name: e.target.value })}
          />
          <input
            className="inp"
            placeholder="@username (unik)"
            value={form.username || ''}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
          />
          <textarea
            className="inp"
            placeholder="Përshkrimi"
            value={form.bio || ''}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setForm({ ...form, file: e.target.files[0] })}
          />
          {err && <p className="text-sm text-red-400">{err}</p>}
          <button className="btn w-full" disabled={saving}>
            {saving ? 'Po ruhet...' : 'Ruaj'}
          </button>
        </form>
      )}

      {vs.length === 0 && (
        <p className="text-center text-white/50 text-sm mt-8">
          Ende nuk ka video.
        </p>
      )}

      <div className="grid grid-cols-3 gap-1 mt-6">
        {vs.map((v, i) => (
          <div
            key={v.id}
            onClick={() => setOpenIndex(i)}
            className="relative aspect-[9/16] bg-card overflow-hidden cursor-pointer"
          >
            <video
              src={`${v.url}#t=0.1`}
              poster={v.thumbnail_url || undefined}
              preload="metadata"
              muted
              playsInline
              className="w-full h-full object-cover pointer-events-none"
            />
            <span className="absolute top-1 left-1 z-10 rounded-full bg-black/60 px-2 py-0.5 text-xs font-bold text-white pointer-events-none">
              ❤️ {fmt(likesOf(v))}
            </span>
            <span className="absolute bottom-1 left-1 z-10 rounded-full bg-black/60 px-2 py-0.5 text-xs font-bold text-white pointer-events-none">
              👁 {fmt(v.views)}
            </span>

            {v.is_private && (
              <span className="absolute bottom-1 right-1 z-10 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white pointer-events-none">
                🔒
              </span>
            )}

            {isMe && (
              <VideoMenu
                video={v}
                onUpdate={(nv) =>
                  setVs((list) => list.map((x) => (x.id === nv.id ? nv : x)))
                }
                onDelete={(vid) =>
                  setVs((list) => list.filter((x) => x.id !== vid))
                }
              />
            )}
          </div>
        ))}
      </div>

      {openIndex !== null && (
        <ProfileVideoViewer
          videos={vs}
          profile={p}
          me={me}
          startIndex={openIndex}
          onClose={() => setOpenIndex(null)}
        />
      )}
    </div>
  );
}
