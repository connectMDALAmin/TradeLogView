'use client';
// Admin → AI: which providers to use, in what order, with which models, and who may use paid ones.
import { useEffect, useState } from 'react';
import { useApp } from '@/lib/store';
import type { SiteConfig } from '@/lib/plans';
import { AiConfig, mergeAi, providerById } from '@/lib/ai';
import { useToast } from '@/components/ui';

type Test = { ok: boolean; ms?: number; error?: string; sample?: string; model?: string; status?: number };

export function AdminAi({ config, save }: { config: SiteConfig; save: (c: SiteConfig) => Promise<void> }) {
  const { user } = useApp(); const toast = useToast();
  const [ai, setAi] = useState<AiConfig>(mergeAi(config.ai));
  const [keys, setKeys] = useState<Record<string, boolean>>({}), [tests, setTests] = useState<Record<string, Test | 'busy'>>({}), [saving, setSaving] = useState(false);
  const auth = async () => ({ Authorization: 'Bearer ' + (await user!.getIdToken()), 'Content-Type': 'application/json' });
  useEffect(() => { (async () => {
    try { const r = await fetch('/api/ai?status=1', { headers: await auth(), cache: 'no-store' }); const d = await r.json(); if (r.ok) setKeys(Object.fromEntries(d.providers.map((p: any) => [p.id, p.hasKey]))); else toast(d.error || 'Could not read AI status'); } catch { toast('Could not read AI status'); }
  })(); }, []); // eslint-disable-line

  const move = (id: string, dir: -1 | 1) => { const o = [...ai.order], i = o.indexOf(id), j = i + dir; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; setAi({ ...ai, order: o }); };
  const toggle = (id: string) => setAi({ ...ai, off: ai.off.includes(id) ? ai.off.filter((x) => x !== id) : [...ai.off, id] });
  const setModel = (id: string, m: string) => { const models = { ...ai.models }; if (m.trim()) models[id] = m.trim(); else delete models[id]; setAi({ ...ai, models }); };
  const test = async (id: string) => {
    setTests((t) => ({ ...t, [id]: 'busy' }));
    try { const r = await fetch('/api/ai', { method: 'POST', headers: await auth(), body: JSON.stringify({ action: 'test', id }) }); const d = await r.json().catch(() => ({ ok: false, error: 'Request failed' })); setTests((t) => ({ ...t, [id]: r.ok ? d : { ok: false, error: d.error || 'Request failed' } })); }
    catch { setTests((t) => ({ ...t, [id]: { ok: false, error: 'Request failed' } })); }
  };
  const doSave = async () => { setSaving(true); try { await save({ ...config, ai: mergeAi(ai) }); toast('AI settings saved. Save before testing a new model.'); } catch (e: any) { toast(e?.message || 'Save failed'); } finally { setSaving(false); } };
  const active = ai.order.filter((id) => keys[id] && !ai.off.includes(id) && (ai.models[id] || providerById(id)?.model));

  return (<div className="card">
    <h3>AI providers<span className="mute small">{active.length ? `${active.length} ready: ${active.map((id) => providerById(id)!.name).join(' → ')}` : 'No provider ready yet'}</span></h3>
    <p className="mute small" style={{ marginTop: 0 }}>Requests try providers from top to bottom. When one hits its limit or fails, the next one answers. Add keys in <b>Vercel → Project → Settings → Environment Variables</b> (never paste them here), then redeploy. Free providers come first by default.</p>
    <div className="scroll"><table className="stack aiprov">
      <thead><tr><th>#</th><th>Provider</th><th>Key</th><th>Model</th><th>On</th><th></th></tr></thead>
      <tbody>{ai.order.map((id, i) => { const p = providerById(id)!, t = tests[id]; return (<tr key={id} className={ai.off.includes(id) ? 'off' : ''}>
        <td data-l="#">{i + 1}<span className="aimove"><button className="btn sm" disabled={i === 0} onClick={() => move(id, -1)} aria-label="Move up">↑</button><button className="btn sm" disabled={i === ai.order.length - 1} onClick={() => move(id, 1)} aria-label="Move down">↓</button></span></td>
        <td data-l="Provider"><b>{p.name}</b> <span className={'tag ' + (p.free ? 'long' : '')}>{p.free ? 'Free' : 'Paid'}</span><div className="mute small">{p.note} <a href={p.signup} target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>Get a key</a></div></td>
        <td data-l="Key">{keys[id] === undefined ? <span className="mute small">…</span> : keys[id] ? <span className="pos small"><b>✓ Set</b></span> : <span className="mute small">Not set<br /><code>{p.env}</code></span>}</td>
        <td data-l="Model"><input className="aimodel" value={ai.models[id] ?? ''} placeholder={p.model || 'model name'} onChange={(e) => setModel(id, e.target.value)} /></td>
        <td data-l="On"><input type="checkbox" checked={!ai.off.includes(id)} onChange={() => toggle(id)} /></td>
        <td className="n" data-l="Test"><button className="btn sm" disabled={!keys[id] || t === 'busy'} onClick={() => test(id)}>{t === 'busy' ? 'Testing…' : 'Test'}</button>
          {t && t !== 'busy' && <div className={'small ' + (t.ok ? 'pos' : 'neg')} style={{ maxWidth: 260, whiteSpace: 'normal' }}>{t.ok ? `✓ OK in ${((t.ms || 0) / 1000).toFixed(1)}s` : `✗ ${t.status ? t.status + ': ' : ''}${t.error}`}</div>}</td>
      </tr>); })}</tbody>
    </table></div>
    <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', marginTop: 12 }}>
      <label className="f">Paid providers can be used by<select value={ai.paidFor} onChange={(e) => setAi({ ...ai, paidFor: e.target.value as AiConfig['paidFor'] })}><option value="pro">Pro and Ultra only</option><option value="all">Everyone (also Starter)</option><option value="none">Nobody (free providers only)</option></select></label>
      <label className="f">Credits per AI report<input type="number" min={0} max={100} value={ai.cost.report} onChange={(e) => setAi({ ...ai, cost: { ...ai.cost, report: +e.target.value } })} /></label>
      <label className="f">Credits per trade review<input type="number" min={0} max={100} value={ai.cost.review} onChange={(e) => setAi({ ...ai, cost: { ...ai.cost, review: +e.target.value } })} /></label>
      <label className="f">Credits per chat question<input type="number" min={0} max={100} value={ai.cost.chat} onChange={(e) => setAi({ ...ai, cost: { ...ai.cost, chat: +e.target.value } })} /></label>
      <label className="f">Credits per Start my day plan<input type="number" min={0} max={100} value={ai.cost.plan} onChange={(e) => setAi({ ...ai, cost: { ...ai.cost, plan: +e.target.value } })} /></label>
      <label className="f">Credits per session review<input type="number" min={0} max={100} value={ai.cost.session} onChange={(e) => setAi({ ...ai, cost: { ...ai.cost, session: +e.target.value } })} /></label>
      <label className="f">Credits per new tag rule<input type="number" min={0} max={100} value={ai.cost.tagRule} onChange={(e) => setAi({ ...ai, cost: { ...ai.cost, tagRule: +e.target.value } })} /></label>
      <label className="f">Credits per voice note<input type="number" min={0} max={100} value={ai.cost.voice} onChange={(e) => setAi({ ...ai, cost: { ...ai.cost, voice: +e.target.value } })} /></label>
      <label className="f">Credits per AI auto-tag batch (25 trades)<input type="number" min={0} max={100} value={ai.cost.tagger} onChange={(e) => setAi({ ...ai, cost: { ...ai.cost, tagger: +e.target.value } })} /></label>
    </div>
    <p className="mute small">Monthly credits per plan are set in Admin → Plans (“AI credits / month”). Admins have unlimited credits. Free tiers are shared by all users, so busy days may fall through to the next provider.</p>
    <button className="btn pri" disabled={saving} onClick={doSave}>{saving ? 'Saving…' : 'Save AI settings'}</button>
  </div>);
}

