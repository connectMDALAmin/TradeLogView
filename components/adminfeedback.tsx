'use client';
// Admin → Feedback: ratings and comments sent from the corner popup.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Feedback } from '@/lib/ads';
import { countryName, flag } from '@/lib/security';
import { fdt } from '@/lib/format';
import { useToast } from './ui';

const FACES = ['😞', '🙁', '😐', '🙂', '😍'];

export function AdminFeedback() {
  const toast = useToast(); const [list, setList] = useState<Feedback[] | null>(null); const [only, setOnly] = useState(0);
  const load = useCallback(async () => {
    try { const s = await getDocs(query(collection(db, 'feedback'), orderBy('at', 'desc'), limit(500))); setList(s.docs.map((d) => ({ ...(d.data() as Feedback), id: d.id }))); }
    catch (e: any) { setList([]); toast('Could not load feedback: ' + (e?.code || e?.message || e)); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  const st = useMemo(() => {
    const l = list || [], n = l.length, avg = n ? l.reduce((s, f) => s + f.rating, 0) / n : 0;
    const by = [1, 2, 3, 4, 5].map((r) => l.filter((f) => f.rating === r).length), week = l.filter((f) => f.at > Date.now() - 7 * 86400000).length;
    return { n, avg, by, week, text: l.filter((f) => f.text).length };
  }, [list]);
  const remove = async (f: Feedback) => { if (!window.confirm('Delete this feedback?')) return; await deleteDoc(doc(db, 'feedback', f.id as string)); toast('Deleted'); load(); };
  if (!list) return <div className="card"><p className="mute">Loading feedback…</p></div>;
  const shown = only ? list.filter((f) => f.rating === only) : list;
  return (<>
    <div className="kpis" style={{ marginBottom: 14 }}>
      <div className="kpi"><span>Average rating</span><b>{st.n ? `${st.avg.toFixed(1)} ${FACES[Math.round(st.avg) - 1] || ''}` : '–'}</b><small>out of 5</small></div>
      <div className="kpi"><span>Responses</span><b>{st.n}</b><small>{st.text} with a comment</small></div>
      <div className="kpi"><span>Last 7 days</span><b>{st.week}</b><small>new responses</small></div>
    </div>
    <div className="card"><h3>Feedback<span style={{ display: 'flex', gap: 8 }}><button className="btn sm" onClick={load}>Refresh</button></span></h3>
      <div className="fbdist">{[5, 4, 3, 2, 1].map((r) => <button key={r} type="button" className={only === r ? 'on' : ''} onClick={() => setOnly(only === r ? 0 : r)} aria-pressed={only === r}>
        <span>{FACES[r - 1]}</span><i><i style={{ width: `${st.n ? (st.by[r - 1] / st.n) * 100 : 0}%` }} /></i><b>{st.by[r - 1]}</b></button>)}</div>
      {!shown.length ? <p className="empty">No feedback yet. Turn on the corner popup in Admin → Ads → Corner popup → “Ask for feedback”.</p> :
        <div className="scroll"><table className="stack"><thead><tr><th>Rating</th><th>Comment</th><th>From</th><th>Page</th><th>When</th><th /></tr></thead><tbody>
          {shown.map((f) => <tr key={f.id}>
            <td data-l="Rating" style={{ fontSize: 22 }} title={`${f.rating} of 5`}>{FACES[f.rating - 1]}</td>
            <td data-l="Comment" style={{ maxWidth: 420, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{f.text || <span className="mute small">No comment</span>}</td>
            <td data-l="From"><b>{f.name || (f.uid ? 'Member' : 'Visitor')}</b>{f.email && <><br /><span className="mute small">{f.email}</span></>}<br /><span className="mute small">{f.country ? `${flag(f.country)} ${countryName(f.country) || f.country}` : ''}{f.device ? ` · ${f.device}` : ''}</span></td>
            <td data-l="Page" className="small">{f.page}</td>
            <td data-l="When" className="small">{fdt(new Date(f.at).toISOString())}</td>
            <td><button className="btn sm dng" onClick={() => remove(f)}>Delete</button></td>
          </tr>)}
        </tbody></table></div>}
    </div>
  </>);
}
