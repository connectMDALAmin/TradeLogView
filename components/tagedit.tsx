'use client';
import { useEffect, useState } from 'react';
import { TagCat, DEFAULT_CATS, DEFAULT_CHECKLIST, PALETTE, catsOf } from '@/lib/tags';
import { useApp } from '@/lib/store';
import { useToast } from './ui';

export const TagIcon = ({ color }: { color: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
    <path d="M3 5.5A2.5 2.5 0 015.5 3h6.1a2.5 2.5 0 011.8.7l7.4 7.4a2.5 2.5 0 010 3.5l-6.1 6.1a2.5 2.5 0 01-3.5 0L3.7 13.4A2.5 2.5 0 013 11.6z" fill={color} />
    <circle cx="8" cy="8" r="2" fill="#fff" />
  </svg>
);

/** One tag category: header + chip box with suggestions, like TradeZella's tag panel. */
export function TagField({ cat, value, onChange, extra = [] }: { cat: TagCat; value: string[]; onChange: (v: string[]) => void; extra?: string[] }) {
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false); const [hi, setHi] = useState(0);
  const all = Array.from(new Set([...cat.opts, ...extra])).filter((o) => !value.includes(o));
  const Q = q.trim().toLowerCase();
  const sug = (Q ? all.filter((o) => o.toLowerCase().includes(Q)) : all).slice(0, 8);
  const canNew = Q && !all.some((o) => o.toLowerCase() === Q) && !value.some((o) => o.toLowerCase() === Q);
  const opts = canNew ? [...sug, `__new__${q.trim()}`] : sug;
  const add = (v: string) => { const x = v.replace(/^__new__/, '').trim(); if (x && !value.includes(x)) onChange([...value, x]); setQ(''); setHi(0); };
  return (
    <div className="tagcat">
      <div className="tagcat-h"><TagIcon color={cat.color} /><b>{cat.name}</b></div>
      <div className="chipbox" onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement)?.focus()}>
        {value.map((v) => <span className="tchip" key={v}>{v}<button type="button" aria-label={`Remove ${v}`} onClick={(e) => { e.stopPropagation(); onChange(value.filter((x) => x !== v)); }}>×</button></span>)}
        <input value={q} placeholder={value.length ? '' : `Add ${cat.name.toLowerCase()}…`} aria-label={`Add ${cat.name}`}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); if (opts[hi]) add(opts[hi]); else if (q.trim()) add(q); }
            else if (e.key === 'ArrowDown') { e.preventDefault(); setHi(Math.min(hi + 1, opts.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setHi(Math.max(hi - 1, 0)); }
            else if (e.key === 'Backspace' && !q && value.length) onChange(value.slice(0, -1));
            else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
          }} />
        {open && opts.length > 0 && <ul className="symlist">{opts.map((o, i) => (
          <li key={o} className={i === hi ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); add(o); }} onMouseEnter={() => setHi(i)}>
            {o.startsWith('__new__') ? <><b>+ Create</b><span>“{o.slice(7)}”</span></> : <b style={{ fontWeight: 500 }}>{o}</b>}</li>))}</ul>}
      </div>
    </div>
  );
}


/** Account page: edit tag categories and the daily checklist. */
export function TagSettings() {
  const { profile, saveProfile } = useApp(); const toast = useToast();
  const [cats, setCats] = useState<TagCat[]>([]); const [list, setList] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { setCats(catsOf(profile).map((c) => ({ ...c, opts: [...c.opts] }))); setList((profile?.checklist && profile.checklist.length ? profile.checklist : DEFAULT_CHECKLIST).join('\n')); }, [profile]);
  const up = (i: number, p: Partial<TagCat>) => setCats(cats.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const save = async () => {
    setBusy(true);
    try {
      const clean = cats.map((c) => ({ ...c, name: c.name.trim() || 'Tags', opts: Array.from(new Set(c.opts.map((o) => o.trim()).filter(Boolean))) }));
      await saveProfile({ tagCats: clean, checklist: list.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20) });
      toast('Tags and checklist saved');
    } catch (e: any) { toast('Could not save: ' + (e.message || e)); } finally { setBusy(false); }
  };
  return (
    <div className="card" style={{ gridColumn: '1 / -1' }}>
      <h3>Tags and checklist<span className="mute small">Used in every trade’s Tags panel and in your journal</span></h3>
      <div className="tagset">{cats.map((c, i) => (
        <div className="tagset-c" key={c.id}>
          <div className="tagset-h">
            <TagIcon color={c.color} />
            <input value={c.name} onChange={(e) => up(i, { name: e.target.value })} aria-label="Category name" />
            <div className="swatches">{PALETTE.map((col) => <button type="button" key={col} aria-label={'Colour ' + col} className={c.color === col ? 'on' : ''} style={{ background: col }} onClick={() => up(i, { color: col })} />)}</div>
            {!['setups', 'mistakes'].includes(c.id) && <button type="button" className="btn sm dng" onClick={() => { if (confirm(`Remove the “${c.name}” category? Tags already on trades stay saved.`)) setCats(cats.filter((_, j) => j !== i)); }}>Remove</button>}
          </div>
          <TagField cat={{ ...c, opts: [] }} value={c.opts} onChange={(v) => up(i, { opts: v })} />
        </div>))}</div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '12px 0 18px' }}>
        <button type="button" className="btn sm" onClick={() => setCats([...cats, { id: 'c' + Date.now().toString(36), name: 'New category', color: PALETTE[cats.length % PALETTE.length], opts: [] }])}>+ Add category</button>
        <button type="button" className="btn sm" onClick={() => { if (confirm('Reset categories to the defaults?')) setCats(DEFAULT_CATS.map((c) => ({ ...c, opts: [...c.opts] }))); }}>Reset to defaults</button>
      </div>
      <label className="f">Daily checklist (one item per line)<textarea value={list} onChange={(e) => setList(e.target.value)} style={{ minHeight: 130 }} /></label>
      <button type="button" className="btn pri" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save tags and checklist'}</button>
    </div>
  );
}
