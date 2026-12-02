'use client';
import { AccessEvent, ACTION_LABEL, ACTION_TONE } from '@/lib/history';
import { fdate, fdt } from '@/lib/format';

export function AccessTimeline({ list, plans, admin }: { list: AccessEvent[]; plans: { id: string; name: string }[]; admin?: boolean }) {
  const pn = (id?: string) => (id ? (plans.find((p) => p.id === id) || { name: id }).name : '');
  if (!list.length) return <p className="empty">No changes to this account’s access yet.</p>;
  return (
    <ol className="timeline">{list.map((e, i) => (
      <li key={e.id || i} className={ACTION_TONE[e.action] || ''}>
        <div className="tl-h"><b>{ACTION_LABEL[e.action] || e.action}</b>{e.plan && <span className="tag">{pn(e.plan)}{e.via ? ' · ' + e.via : ''}</span>}<span className="mute small">{fdt(e.at)}</span></div>
        <div className="small">
          {e.action === 'lots' ? <>Lots this cycle set to <b>{e.days}</b></> : null}
          {e.toEndMs ? <>Access {e.toEndMs > e.at ? <>until <b>{fdate(e.toEndMs)}</b></> : <>ended on <b>{fdate(e.toEndMs)}</b></>}</> : null}
          {e.fromPlan ? <span className="mute"> (before: {pn(e.fromPlan)}{e.fromEndMs ? `, until ${fdate(e.fromEndMs)}` : ''})</span> : null}
        </div>
        {e.reason && <div className="small tl-r">Reason: {e.reason}</div>}
        {admin && <div className="mute small">by {e.by}{e.requestId ? ` · request #${e.requestId.slice(0, 6).toUpperCase()}` : ''}</div>}
      </li>))}</ol>
  );
}
