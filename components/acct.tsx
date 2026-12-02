'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { lim, planOf } from '@/lib/plans';
import { useToast } from './ui';

const IDEAS = ['Exness Real', 'Cent account', 'Funded 50K', 'Prop challenge', 'Demo practice'];

/** How many trading accounts this user may have, and whether they can add one more. */
export function useAccountCap() {
  const { profile, config } = useApp();
  const plan = planOf(config, profile), cap = profile?.role === 'admin' ? Infinity : lim(plan.accounts), n = (profile?.accounts || []).length;
  return { plan, cap, n, full: n >= cap };
}

/* Name a new trading account (used on the dashboard, import page and add-trade window). */
export function NewAccountForm({ onCreated, compact = false, inline = false, onCancel }: { onCreated?: (name: string) => void; compact?: boolean; inline?: boolean; onCancel?: () => void }) {
  const { profile, saveProfile, demo } = useApp(); const toast = useToast(); const { plan, cap, full } = useAccountCap();
  const [name, setName] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (!profile) return null;
  const list = profile.accounts || [];
  if (full) return <p className="small mute" style={{ margin: 0 }}>Your {plan.name} plan allows {cap === 1 ? '1 trading account' : `${cap} trading accounts`}. <Link href="/app/billing">Upgrade</Link> to add more.</p>;
  const create = async (e?: React.FormEvent) => {
    e?.preventDefault(); const n = name.trim().replace(/\s+/g, ' ');
    if (!n) { setErr('Enter a name for your trading account.'); return; }
    if (n.length > 40) { setErr('Use 40 characters or fewer.'); return; }
    if (list.some((a) => a.toLowerCase() === n.toLowerCase())) { setErr('You already have an account with that name.'); return; }
    setBusy(true);
    try { await saveProfile({ accounts: [...list, n] }); toast(demo ? 'Account added (demo, not saved)' : `Trading account “${n}” created`); setName(''); onCreated?.(n); }
    catch { setErr('Could not create the account. Try again.'); }
    finally { setBusy(false); }
  };
  // inline: used inside another form (add-trade window), so it must not be a <form> itself.
  const Wrap = (inline ? 'div' : 'form') as any;
  return (
    <Wrap {...(inline ? {} : { onSubmit: create, noValidate: true })} className="newacct">
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input value={name} onChange={(e) => { setName(e.target.value); setErr(''); }} onKeyDown={inline ? (e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } if (e.key === 'Escape' && onCancel) { e.preventDefault(); e.stopPropagation(); onCancel(); } } : undefined}
          placeholder="Account name, like Exness Real" aria-label="Trading account name" maxLength={40} style={{ flex: '1 1 200px' }} autoFocus={!compact || inline} />
        <button type={inline ? 'button' : 'submit'} className="btn pri" disabled={busy} onClick={inline ? () => create() : undefined}>{busy ? 'Creating…' : 'Create account'}</button>
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
      </div>
      {err && <p className="small" role="alert" style={{ color: 'var(--down)', margin: '6px 0 0' }}>{err}</p>}
      {!compact && <div className="chips" style={{ marginTop: 10 }}>{IDEAS.filter((x) => !list.includes(x)).map((x) => <button type="button" key={x} className="chip" onClick={() => { setName(x); setErr(''); }}>{x}</button>)}</div>}
    </Wrap>
  );
}

/* Shown instead of import / add-trade until the user has at least one trading account. */
export function CreateFirstAccount({ onCreated }: { onCreated?: (name: string) => void }) {
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <h3 style={{ marginBottom: 4 }}>Create your trading account</h3>
      <p className="mute" style={{ marginTop: 0 }}>Give each broker or prop account its own name, so you can see results per account. You can add more later in Account.</p>
      <NewAccountForm onCreated={onCreated} />
    </div>
  );
}
