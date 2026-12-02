'use client';
import { Hd } from '@/components/guide';
import { useState } from 'react';
import { useApp } from '@/lib/store';
import { Playbook, rulesOf } from '@/lib/tags';
import { cls, pct, pfs, sm } from '@/lib/format';
import { stats } from '@/lib/stats';
import { Modal, useToast } from '@/components/ui';

const EMOJI = ['😀', '📈', '📉', '🎯', '⚡', '🔥', '🧠', '💎', '🚀', '🛡️', '🐂', '🐻'];
const blank = (): Playbook => ({ id: 'pb' + Date.now().toString(36), name: '', emoji: '🎯', desc: '', groups: [{ name: 'Market context', rules: [''] }, { name: 'Entry criteria', rules: [''] }, { name: 'Exit criteria', rules: [''] }] });

export default function Playbooks() {
  const { playbooks, savePlaybook, deletePlaybook, trades } = useApp(); const toast = useToast();
  const [edit, setEdit] = useState<Playbook | null>(null);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (!edit) return;
    const p = { ...edit, name: edit.name.trim(), groups: edit.groups.map((g) => ({ name: g.name.trim() || 'Rules', rules: g.rules.map((r) => r.trim()).filter(Boolean) })).filter((g) => g.rules.length) };
    if (!p.name) { toast('Give your playbook a name'); return; }
    await savePlaybook(p); toast('Playbook saved'); setEdit(null);
  };
  const G = (fn: (g: Playbook['groups']) => Playbook['groups']) => edit && setEdit({ ...edit, groups: fn(edit.groups) });
  return (<>
    <div className="card" style={{ marginBottom: 14, display: 'flex', gap: 14, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <div><h3 style={{ margin: 0 }}><Hd k="playbook">Your playbooks</Hd></h3><p className="mute small" style={{ margin: '4px 0 0' }}>Write the rules of each setup once. Then tick the rules you followed on every trade and see which playbook really makes money.</p></div>
      <button className="btn pri" onClick={() => setEdit(blank())}>+ New playbook</button>
    </div>
    {!playbooks.length && <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}><h3>No playbooks yet</h3><p className="mute">Start with your best setup: when it appears, how you enter, and how you exit.</p><button className="btn pri" onClick={() => setEdit(blank())}>Create your first playbook</button></div>}
    <div className="pbgrid">{playbooks.map((p) => {
      const ts = trades.filter((t) => t.pb === p.id), s = stats(ts), rules = rulesOf(p);
      const follow = ts.length && rules.length ? ts.reduce((a, t) => a + rules.filter((r) => t.rules?.[r.key]).length / rules.length, 0) / ts.length : 0;
      return (<div className="card pbc" key={p.id}>
        <div className="pbtitle"><span>{p.emoji}</span><b>{p.name}</b>
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}><button className="btn sm" onClick={() => setEdit(JSON.parse(JSON.stringify(p)))}>Edit</button>
            <button className="btn sm dng" onClick={async () => { if (confirm(`Delete “${p.name}”? Trades keep their other data.`)) { await deletePlaybook(p.id); toast('Playbook deleted'); } }}>Delete</button></span></div>
        {p.desc && <p className="mute small" style={{ margin: '0 0 10px' }}>{p.desc}</p>}
        <div className="facts auto" style={{ marginBottom: 10 }}>
          <div><span>Trades</span><b>{ts.length}</b></div><div><span>Net P&L</span><b className={cls(s.net)}>{sm(s.net)}</b></div>
          <div><span>Win rate</span><b>{pct(s.wr, 0)}</b></div><div><span>Profit factor</span><b>{ts.length ? pfs(s.pf) : '—'}</b></div>
          <div><span>Rules followed</span><b>{ts.length ? pct(follow, 0) : '—'}</b></div></div>
        <details><summary className="small">{rules.length} rules</summary>{p.groups.map((g, i) => <div key={i} className="pbgroup"><h4>{g.name}</h4><ul className="small">{g.rules.map((r, j) => <li key={j}>{r}</li>)}</ul></div>)}</details>
      </div>);
    })}</div>

    <Modal open={!!edit} onClose={() => setEdit(null)} title={edit && playbooks.some((p) => p.id === edit.id) ? 'Edit playbook' : 'New playbook'}>
      {edit && <form onSubmit={save}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'end' }}>
          <label className="f" style={{ flex: 'none' }}>Icon<select value={edit.emoji} onChange={(e) => setEdit({ ...edit, emoji: e.target.value })} style={{ width: 70 }}>{EMOJI.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="f" style={{ flex: 1 }}>Name<input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="e.g. Opening range breakout" required /></label></div>
        <label className="f">Description (optional)<input value={edit.desc} onChange={(e) => setEdit({ ...edit, desc: e.target.value })} placeholder="When does this setup appear?" /></label>
        {edit.groups.map((g, gi) => (<div className="pbedit" key={gi}>
          <div style={{ display: 'flex', gap: 8 }}><input value={g.name} onChange={(e) => G((gs) => gs.map((x, j) => (j === gi ? { ...x, name: e.target.value } : x)))} aria-label="Section name" style={{ fontWeight: 600 }} />
            <button type="button" className="btn sm dng" onClick={() => G((gs) => gs.filter((_, j) => j !== gi))}>Remove</button></div>
          {g.rules.map((r, ri) => (<div key={ri} style={{ display: 'flex', gap: 8, marginTop: 6 }}><input value={r} onChange={(e) => G((gs) => gs.map((x, j) => (j === gi ? { ...x, rules: x.rules.map((y, k) => (k === ri ? e.target.value : y)) } : x)))} placeholder="A rule you can tick yes/no" />
            <button type="button" className="btn sm" aria-label="Remove rule" onClick={() => G((gs) => gs.map((x, j) => (j === gi ? { ...x, rules: x.rules.filter((_, k) => k !== ri) } : x)))}>×</button></div>))}
          <button type="button" className="linkbtn small" style={{ marginTop: 6, textDecoration: 'underline' }} onClick={() => G((gs) => gs.map((x, j) => (j === gi ? { ...x, rules: [...x.rules, ''] } : x)))}>+ Add rule</button>
        </div>))}
        <button type="button" className="btn sm" onClick={() => G((gs) => [...gs, { name: 'New section', rules: [''] }])} style={{ margin: '4px 0 14px' }}>+ Add section</button>
        <div><button className="btn pri">Save playbook</button></div>
      </form>}
    </Modal>
  </>);
}
