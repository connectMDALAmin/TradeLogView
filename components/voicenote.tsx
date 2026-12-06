'use client';
// Speak (or type) a quick note about a trade; the AI tidies it into Idea / Management / Emotion / Lesson and suggests tags.
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/lib/store';
import { aiFetch } from '@/lib/aiclient';
import { catsOf } from '@/lib/tags';
import { useToast } from './ui';

export function VoiceNote({ tradeId, onNote, onTags }: { tradeId: string; onNote: (s: string) => void; onTags: (cat: string, v: string[]) => void }) {
  const { user, demo, profile } = useApp(); const toast = useToast();
  const [open, setOpen] = useState(false), [raw, setRaw] = useState(''), [rec, setRec] = useState(false), [busy, setBusy] = useState(false);
  const [sug, setSug] = useState<Record<string, string[]>>({});
  const sr = useRef<any>(null), base = useRef('');
  const Speech = typeof window !== 'undefined' ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) : null;
  useEffect(() => () => sr.current?.stop?.(), []);
  const start = () => {
    if (!Speech) { toast('Voice typing is not supported in this browser. Type your note instead, or use Chrome.'); return; }
    const r = new Speech(); r.lang = navigator.language || 'en-US'; r.continuous = true; r.interimResults = true;
    base.current = raw ? raw.trim() + ' ' : '';
    r.onresult = (e: any) => { let s = ''; for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript; setRaw(base.current + s); };
    r.onerror = (e: any) => { if (e.error === 'not-allowed') toast('Allow the microphone to use voice notes.'); setRec(false); };
    r.onend = () => setRec(false);
    sr.current = r; r.start(); setRec(true);
  };
  const stop = () => { sr.current?.stop(); setRec(false); };
  const tidy = async () => {
    if (demo) { toast('Create a free account to use voice notes.'); return; }
    stop(); setBusy(true);
    try { const d = await aiFetch(user, '/api/ai/coach', { action: 'voice', tradeId, text: raw }); onNote(d.note); setSug(d.tags || {}); setRaw(''); toast('Note added. Check it and press Save.'); }
    catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };
  const cats = catsOf(profile), sugN = Object.values(sug).flat().length;
  if (!open) return <div className="vnbar"><button type="button" className="btn sm" onClick={() => { setOpen(true); setTimeout(start, 50); }}>🎙 Speak your note</button><span className="mute small">Talk for 10 seconds; AI writes it up and suggests tags.</span></div>;
  return (<div className="vn">
    <div className="vnhead">{rec ? <button type="button" className="btn sm dng" onClick={stop}><i className="recdot" /> Stop</button> : <button type="button" className="btn sm" onClick={start}>🎙 {raw ? 'Keep talking' : 'Start'}</button>}
      <span className="mute small">{rec ? 'Listening… say why you took it, how you managed it, how you felt.' : Speech ? 'Or type below.' : 'Type your note below.'}</span>
      <button type="button" className="x" aria-label="Close" onClick={() => { stop(); setOpen(false); }}>×</button></div>
    <textarea value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="e.g. took it because price broke the high, moved my stop too early, felt rushed, next time wait for the retest" style={{ minHeight: 70 }} />
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}><button type="button" className="btn pri sm" disabled={busy || raw.trim().length < 8} onClick={tidy}>{busy ? 'Writing…' : 'Write it up with AI · 1 credit'}</button></div>
    {sugN > 0 && <p className="small" style={{ margin: 0 }}>Suggested tags: {(Object.entries(sug) as [string, string[]][]).flatMap(([c, vs]) => vs.map((v) => <button key={c + v} type="button" className="chip" onClick={() => { onTags(c, [v]); setSug((s) => ({ ...s, [c]: s[c].filter((x) => x !== v) })); }}>+ {v} <span className="mute">· {cats.find((x) => x.id === c)?.name}</span></button>))}</p>}
  </div>);
}
