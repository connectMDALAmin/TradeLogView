'use client';
// Bell in the app's top bar with notices published in Admin → In-app notices.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useApp } from '@/lib/store';
import { access } from '@/lib/plans';
import { fdate } from '@/lib/format';
import { Ico } from './ui';

type N = { id: string; title: string; body: string; link?: string; audience: 'all' | 'free' | 'paid'; tone: string; on: boolean; at: number };
export function NoticeBell() {
  const { profile, demo } = useApp(); const [list, setList] = useState<N[]>([]), [seen, setSeen] = useState<string[]>([]), [open, setOpen] = useState(false);
  useEffect(() => { try { setSeen(JSON.parse(localStorage.getItem('tlv.notices') || '[]')); } catch { /* ignore */ } }, []);
  useEffect(() => {
    if (demo || !profile) return;
    const paid = (() => { const a = access(profile); return a.active && a.plan !== 'free'; })();
    getDocs(query(collection(db, 'notices'), orderBy('at', 'desc'), limit(20))).then((s) => setList(s.docs.map((d) => ({ ...(d.data() as N), id: d.id })).filter((n) => n.on && (n.audience === 'all' || (n.audience === 'paid') === paid)).slice(0, 8))).catch(() => {});
  }, [profile, demo]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!(e.target as Element | null)?.closest?.('.nbell')) setOpen(false); };
    document.addEventListener('mousedown', close); return () => document.removeEventListener('mousedown', close);
  }, [open]);
  if (!list.length) return null;
  const unseen = list.filter((n) => !seen.includes(n.id)).length;
  const toggle = () => { setOpen(!open); if (!open && unseen) { const s = [...new Set([...seen, ...list.map((n) => n.id)])].slice(-100); setSeen(s); try { localStorage.setItem('tlv.notices', JSON.stringify(s)); } catch { /* ignore */ } } };
  return (<div className="pmenu nbell">
    <button className="hbtn" onClick={toggle} aria-label={`What’s new${unseen ? `, ${unseen} new` : ''}`} title="What’s new"><Ico k="bell" />{unseen > 0 && <i className="pdot" />}</button>
    {open && <div className="pdrop hdrop nlist" role="menu"><div className="psec">What’s new</div>
      {list.map((n) => { const inner = <><span className={'ntone ' + n.tone} /><span><b>{n.title}</b><small>{n.body}</small><small className="mute">{fdate(n.at)}</small></span></>;
        return n.link ? <Link key={n.id} href={n.link} className="nitem2" onClick={() => setOpen(false)}>{inner}</Link> : <div key={n.id} className="nitem2">{inner}</div>; })}
    </div>}
  </div>);
}
