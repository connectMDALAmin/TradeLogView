'use client';
// Admin → Ads: where ads show, Google AdSense, and sponsor ads (banners / GIFs / text cards) with views and clicks.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { clean } from '@/lib/store';
import type { SiteConfig } from '@/lib/plans';
import { AD_MODES, AD_PLACES, Ad, AdPlace, AdStat, AdsConfig, PLACE_INFO, SPONSOR_LABEL, SPONSOR_PLACES, adProblems, adStatus, blankAd, dayKey, parseAdCode, safeImage, sumStats } from '@/lib/ads';
import { Modal, useToast } from './ui';
import { previewPopup } from './cornerpopup';
import type { AfterFeedback, PopupConfig, PopupMode } from '@/lib/ads';

const MAX_IMG = 500 * 1024; // uploaded images are stored inside the ad, so keep them small
const toDate = (ms: number) => (ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '');
const fromDate = (s: string, end = false) => (s ? new Date(s + (end ? 'T23:59:59' : 'T00:00:00')).getTime() : 0);
const pct = (x: number) => (x * 100).toFixed(x && x < 0.01 ? 2 : 1) + '%';
const STATUS: Record<string, [string, string]> = { live: ['Live', 'ok'], paused: ['Paused', ''], scheduled: ['Scheduled', ''], ended: ['Ended', 'bad'] };

export function AdminAds({ config, save }: { config: SiteConfig; save: (c: SiteConfig) => Promise<void> }) {
  const toast = useToast();
  const [set, setSet] = useState<AdsConfig>(config.ads);
  useEffect(() => setSet(config.ads), [config.ads]);
  const [ads, setAds] = useState<Ad[] | null>(null), [stats, setStats] = useState<AdStat[]>([]), [days, setDays] = useState(30);
  const [edit, setEdit] = useState<Ad | null>(null);

  const load = useCallback(async () => {
    try {
      const a = await getDocs(collection(db, 'ads'));
      setAds(a.docs.map((d) => ({ ...blankAd(), ...(d.data() as Omit<Ad, 'id'>), id: d.id })).sort((x, y) => y.createdMs - x.createdMs));
      const s = await getDocs(query(collection(db, 'adstats'), where('day', '>=', dayKey(Date.now() - 89 * 86400000))));
      setStats(s.docs.map((d) => d.data() as AdStat));
    } catch (e: any) { setAds([]); toast('Could not load ads: ' + (e?.code || e?.message || e)); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const sums = useMemo(() => sumStats(stats, days), [stats, days]);
  const totals = useMemo(() => Object.keys(sums).reduce((t, k) => ({ imp: t.imp + sums[k].imp, clk: t.clk + sums[k].clk }), { imp: 0, clk: 0 }), [sums]);
  const liveFor = (p: AdPlace) => (ads || []).filter((a) => a.places.includes(p) && adStatus(a) === 'live').length;

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = set.client.trim();
    if (client && !/^ca-pub-\d{6,}$/.test(client)) { toast('AdSense publisher ID looks like ca-pub-1234567890123456'); return; }
    try { await save({ ...config, ads: { ...set, client } }); toast('Ad settings saved'); } catch (e: any) { toast(e?.message || 'Could not save'); }
  };
  const upPlace = (p: AdPlace, k: 'mode' | 'slot', v: string) => setSet({ ...set, places: { ...set.places, [p]: { ...set.places[p], [k]: v } } });

  const toggle = async (a: Ad) => { await updateDoc(doc(db, 'ads', a.id), { active: !a.active }); toast(a.active ? 'Ad paused' : 'Ad is live again'); load(); };
  const remove = async (a: Ad) => {
    if (!window.confirm(`Delete the ad “${a.name}”? Its view and click history is kept.`)) return;
    await deleteDoc(doc(db, 'ads', a.id)); toast('Ad deleted'); load();
  };

  return (<>
    <form onSubmit={saveSettings} className="card"><h3>Where ads show<span className="mute small">People on Pro or Ultra {set.hidePaid ? 'see no ads' : 'also see ads'}</span></h3>
      <div className="scroll"><table className="stack"><thead><tr><th>Place</th><th>Shows</th><th>AdSense ad unit ID</th><th className="n">Live sponsor ads</th></tr></thead><tbody>
        {AD_PLACES.map((p) => <tr key={p}>
          <td><b>{PLACE_INFO[p][0]}</b><div className="mute small">{PLACE_INFO[p][1]}</div></td>
          <td><select value={set.places[p].mode} onChange={(e) => upPlace(p, 'mode', e.target.value)} aria-label={`What shows in ${PLACE_INFO[p][0]}`}>{AD_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></td>
          <td>{set.places[p].mode === 'adsense' ? <input value={set.places[p].slot} placeholder="e.g. 1234567890" onChange={(e) => upPlace(p, 'slot', e.target.value.replace(/\D/g, ''))} aria-label={`AdSense unit for ${PLACE_INFO[p][0]}`} /> : <span className="mute small">–</span>}</td>
          <td className="n">{ads ? liveFor(p) : '…'}</td>
        </tr>)}
      </tbody></table></div>
      <p className="mute small">Sponsor ads: if no sponsor ad is live for a place, our own promos show there instead. Google AdSense: a place without an ad unit ID shows our own promos.</p>
      <div className="grid2" style={{ marginTop: 10 }}>
        <label className="f">Google AdSense publisher ID<input value={set.client} placeholder="ca-pub-1234567890123456" onChange={(e) => setSet({ ...set, client: e.target.value })} /></label>
        <label className="achk" style={{ alignSelf: 'end', paddingBottom: 10 }}><input type="checkbox" checked={set.hidePaid} onChange={(e) => setSet({ ...set, hidePaid: e.target.checked })} /> Hide ads for Pro and Ultra users</label>
      </div>
      {AD_PLACES.some((p) => set.places[p].mode === 'adsense') && <p className="mute small">Before turning on AdSense: get the site approved in AdSense, update the Privacy Policy and add a cookie-consent banner for EU/UK visitors (see docs/ADS.md in the code).</p>}
      <button className="btn pri" type="submit" style={{ marginTop: 6 }}>Save ad settings</button>
    </form>

    <PopupEditor config={config} save={save} liveAds={(ads || []).filter((a) => a.places.includes('popup') && adStatus(a) === 'live').length} />

    <div className="card" style={{ marginTop: 14 }}>
      <h3>Sponsor ads<span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <select value={days} onChange={(e) => setDays(+e.target.value)} aria-label="Stats period" style={{ width: 'auto', minHeight: 34 }}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select>
        <button className="btn sm" onClick={load}>Refresh</button>
        <button className="btn sm pri" onClick={() => setEdit({ ...blankAd(), id: '' })}>+ New ad</button></span></h3>
      <div className="kpis" style={{ marginBottom: 12 }}>
        <div className="kpi"><span>Views</span><b>{totals.imp.toLocaleString()}</b><small>sponsor ads, last {days} days</small></div>
        <div className="kpi"><span>Clicks</span><b>{totals.clk.toLocaleString()}</b><small>last {days} days</small></div>
        <div className="kpi"><span>Click rate</span><b>{totals.imp ? pct(totals.clk / totals.imp) : '–'}</b><small>clicks ÷ views</small></div>
      </div>
      {!ads ? <p className="mute">Loading ads…</p> : !ads.length ? <p className="empty">No sponsor ads yet. Add a broker banner, a GIF or a text ad with “+ New ad”, then set a place to “Sponsor ads” above.</p> :
        <div className="scroll"><table className="stack"><thead><tr><th>Ad</th><th>Places</th><th>Status</th><th>Runs</th><th className="n">Views</th><th className="n">Clicks</th><th className="n">CTR</th><th /></tr></thead><tbody>
          {ads.map((a) => { const s = sums[a.id] || { imp: 0, clk: 0, ctr: 0 }, st = STATUS[adStatus(a)]; return (<tr key={a.id}>
            <td><div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>{safeImage(a.image) ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={safeImage(a.image)} alt="" style={{ width: 64, height: 36, objectFit: 'cover', borderRadius: 6, background: 'var(--panel2)' }} /> : <span className="tag">Text</span>}
              <div><b>{a.name}</b><div className="mute small">{a.sponsor || '—'} · {a.kind === 'banner' ? 'Banner' : 'Text ad'}</div></div></div></td>
            <td className="small">{a.places.map((p) => SPONSOR_LABEL[p] || p).join(', ')}</td>
            <td><span className={'tag ' + st[1]}>{st[0]}</span></td>
            <td className="small">{toDate(a.startMs) || 'now'} → {toDate(a.endMs) || 'no end'}</td>
            <td className="n">{s.imp.toLocaleString()}</td><td className="n">{s.clk.toLocaleString()}</td><td className="n">{s.imp ? pct(s.ctr) : '–'}</td>
            <td><span className="mact"><button className="btn sm" onClick={() => setEdit(a)}>Edit</button><button className="btn sm" onClick={() => toggle(a)}>{a.active ? 'Pause' : 'Resume'}</button><button className="btn sm dng" onClick={() => remove(a)}>Delete</button></span></td>
          </tr>); })}
        </tbody></table></div>}
      <p className="mute small">A view is counted when at least half of the ad is on screen. Google AdSense numbers are in your AdSense account, not here.</p>
    </div>
    {edit && <AdEditor ad={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
  </>);
}

function AdEditor({ ad, onClose, onSaved }: { ad: Ad; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const { id, ...init } = ad;
  const [a, setA] = useState<Omit<Ad, 'id'>>(init), [busy, setBusy] = useState(false);
  const [code, setCode] = useState(''), [codeMsg, setCodeMsg] = useState('');
  const useCode = () => {
    const p = parseAdCode(code);
    if (!p) { setCodeMsg('Could not find a https link or image in this code.'); return; }
    setA((x) => ({ ...x, kind: 'banner', link: p.link || x.link, image: p.image || x.image, alt: p.alt || x.alt, sponsor: x.sponsor || p.sponsor,
      name: x.name || [p.sponsor || 'Banner', p.width && p.height ? `${p.width}×${p.height}` : ''].filter(Boolean).join(' ') }));
    setCodeMsg(`Read from the code: ${[p.link && 'link', p.image && 'image', p.width && p.height && `size ${p.width}×${p.height}`].filter(Boolean).join(', ')}. Check the fields below, then save.`);
  };
  const up = <K extends keyof Omit<Ad, 'id'>>(k: K, v: Omit<Ad, 'id'>[K]) => setA((x) => ({ ...x, [k]: v }));
  const problems = adProblems(a);
  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(png|jpe?g|gif|webp)$/.test(f.type)) { toast('Use a PNG, JPG, GIF or WebP image'); return; }
    if (f.size > MAX_IMG) { toast(`Image is ${(f.size / 1024).toFixed(0)} KB. Keep it under 500 KB, or paste an image URL instead.`); return; }
    const r = new FileReader(); r.onload = () => up('image', String(r.result)); r.readAsDataURL(f);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (problems.length) { toast(problems[0]); return; }
    setBusy(true);
    try {
      const ref = id ? doc(db, 'ads', id) : doc(collection(db, 'ads'));
      await setDoc(ref, clean({ ...a, name: a.name.trim(), sponsor: a.sponsor.trim(), link: a.link.trim(), image: a.image.trim(), weight: Math.max(1, Math.min(10, Math.round(a.weight) || 1)) }));
      toast(id ? 'Ad updated' : 'Ad created'); onSaved();
    } catch (err: any) { toast(err?.message || 'Could not save the ad'); } finally { setBusy(false); }
  };
  return (<Modal open onClose={onClose} title={id ? 'Edit ad' : 'New sponsor ad'}>
    <form onSubmit={submit}>
      <details className="adcode" open={!id}>
        <summary>Paste banner code from a broker or partner</summary>
        <p className="mute small">Copy the banner code from the partner area (for example Exness → Promo materials → Get code) and paste it here. We take only the link and the image from it; the code itself is never put on the site.</p>
        <textarea value={code} onChange={(e) => { setCode(e.target.value); setCodeMsg(''); }} rows={4} placeholder={'<a href="https://…"><img src="https://…/banner.jpg" width="728" height="90" alt="" /></a>'} aria-label="Banner code" />
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 }}>
          <button type="button" className="btn sm pri" disabled={!code.trim()} onClick={useCode}>Use this code</button>
          {codeMsg && <span className="small" role="status">{codeMsg}</span>}
        </div>
      </details>
      <div className="grid2">
        <label className="f">Name (only you see it)<input value={a.name} onChange={(e) => up('name', e.target.value)} placeholder="Exness December banner" /></label>
        <label className="f">Sponsor (shown as “Sponsored · …”)<input value={a.sponsor} onChange={(e) => up('sponsor', e.target.value)} placeholder="Exness" /></label>
      </div>
      <div className="cf" style={{ marginBottom: 12 }}><span>Type</span><div className="seg" role="group" aria-label="Ad type">
        <button type="button" className={a.kind === 'banner' ? 'on' : ''} onClick={() => up('kind', 'banner')}>Banner / GIF</button>
        <button type="button" className={a.kind === 'card' ? 'on' : ''} onClick={() => up('kind', 'card')}>Text ad</button></div></div>
      <label className="f">{a.kind === 'banner' ? 'Image or GIF' : 'Logo (optional)'} — paste a URL (https://…)
        <input value={a.image.startsWith('data:') ? '' : a.image} placeholder={a.image.startsWith('data:') ? 'Uploaded image in use' : 'https://…/banner.gif'} onChange={(e) => up('image', e.target.value)} /></label>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', margin: '-4px 0 10px' }}>
        <label className="btn sm">Upload image<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => pickFile(e.target.files?.[0])} /></label>
        <span className="mute small">PNG, JPG, GIF or WebP, up to 500 KB. Wide banners such as 728×90 or 970×250 work best.</span>
        {a.image && <button type="button" className="linkbtn small" onClick={() => up('image', '')}>Remove image</button>}
      </div>
      {safeImage(a.image) && /* eslint-disable-next-line @next/next/no-img-element */ <img src={safeImage(a.image)} alt="Preview" style={{ maxWidth: '100%', maxHeight: 160, borderRadius: 8, marginBottom: 10, display: 'block' }} />}
      {a.kind === 'banner'
        ? <label className="f">Alt text (for screen readers)<input value={a.alt} onChange={(e) => up('alt', e.target.value)} placeholder="Trade gold with Exness" /></label>
        : <><label className="f">Title<input value={a.title} maxLength={80} onChange={(e) => up('title', e.target.value)} /></label>
          <label className="f">Text<textarea value={a.text} maxLength={200} onChange={(e) => up('text', e.target.value)} /></label>
          <label className="f">Button text<input value={a.cta} maxLength={30} onChange={(e) => up('cta', e.target.value)} /></label></>}
      <label className="f">Link (where a click goes)<input value={a.link} onChange={(e) => up('link', e.target.value)} placeholder="https://one.exness.link/a/…" /></label>
      <div className="cf" style={{ marginBottom: 12 }}><span>Show in</span><div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>{SPONSOR_PLACES.map((p) => <label key={p} className="achk"><input type="checkbox" checked={a.places.includes(p)} onChange={(e) => up('places', e.target.checked ? [...a.places, p] : a.places.filter((x) => x !== p))} /> {SPONSOR_LABEL[p]}</label>)}</div></div>
      <div className="grid2">
        <label className="f">Start date<input type="date" value={toDate(a.startMs)} onChange={(e) => up('startMs', fromDate(e.target.value))} /></label>
        <label className="f">End date (empty = no end)<input type="date" value={toDate(a.endMs)} onChange={(e) => up('endMs', fromDate(e.target.value, true))} /></label>
      </div>
      <div className="grid2">
        <label className="f">Weight (1–10, higher shows more often)<input type="number" min={1} max={10} value={a.weight} onChange={(e) => up('weight', +e.target.value)} /></label>
        <label className="achk" style={{ alignSelf: 'end', paddingBottom: 10 }}><input type="checkbox" checked={a.active} onChange={(e) => up('active', e.target.checked)} /> Active</label>
      </div>
      {problems.length > 0 && <p className="err small">{problems.join(' · ')}</p>}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}><button className="btn pri" disabled={busy} type="submit">{busy ? 'Saving…' : id ? 'Save ad' : 'Create ad'}</button><button className="btn" type="button" onClick={onClose}>Cancel</button></div>
    </form>
  </Modal>);
}

const POP_MODES: [PopupMode, string][] = [['off', 'Off'], ['feedback', 'Ask for feedback'], ['sponsor', 'Sponsor ad'], ['message', 'My own message (notice)'], ['quote', 'Trading quote']];
const AFTER: [AfterFeedback, string][] = [['quote', 'Trading quote'], ['sponsor', 'Sponsor ad'], ['message', 'My own message (notice)'], ['off', 'Nothing']];
function PopupEditor({ config, save, liveAds }: { config: SiteConfig; save: (c: SiteConfig) => Promise<void>; liveAds: number }) {
  const toast = useToast();
  const [p, setP] = useState<PopupConfig>(config.ads.popup);
  useEffect(() => setP(config.ads.popup), [config.ads.popup]);
  const up = <K extends keyof PopupConfig>(k: K, v: PopupConfig[K]) => setP((x) => ({ ...x, [k]: v }));
  const submit = async (andPreview: boolean) => {
    if (p.mode === 'message' && p.link && !p.link.startsWith('/') && !/^https:\/\//.test(p.link)) { toast('Link must start with https:// or / (a page on this site)'); return; }
    try {
      await save({ ...config, ads: { ...config.ads, popup: { ...p, delaySec: Math.max(5, Math.round(p.delaySec) || 40), autoHideSec: Math.max(0, Math.round(p.autoHideSec) || 0), version: Date.now() } } });
      toast('Popup saved'); if (andPreview) setTimeout(previewPopup, 600);
    } catch (e: any) { toast(e?.message || 'Could not save'); }
  };
  return (<form className="card" style={{ marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); submit(false); }}>
    <h3>Corner popup<span className="mute small">A small card in the bottom-right corner after a while</span></h3>
    <div className="grid2">
      <label className="f">What it shows<select value={p.mode} onChange={(e) => up('mode', e.target.value as PopupMode)}>{POP_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label className="f">Where<select value={p.where} onChange={(e) => up('where', e.target.value as PopupConfig['where'])}><option value="all">Whole site</option><option value="public">Public pages only</option><option value="app">Inside the app only</option></select></label>
      <label className="f">Show after (seconds on the site)<input type="number" min={5} value={p.delaySec} onChange={(e) => up('delaySec', +e.target.value)} /></label>
      <label className="f">Hide by itself after (seconds, 0 = never)<input type="number" min={0} value={p.autoHideSec} onChange={(e) => up('autoHideSec', +e.target.value)} /></label>
      {p.mode === 'feedback' && <label className="f">People who already sent feedback see<select value={p.afterFeedback} onChange={(e) => up('afterFeedback', e.target.value as AfterFeedback)}>{AFTER.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
    </div>
    {p.mode === 'sponsor' && <p className={'small ' + (liveAds ? 'mute' : 'err')}>{liveAds ? `${liveAds} live sponsor ad${liveAds > 1 ? 's have' : ' has'} “Corner popup” ticked.` : 'No live sponsor ad has “Corner popup” ticked yet. Tick it in an ad below.'}</p>}
    {p.mode === 'feedback' && p.afterFeedback === 'sponsor' && <p className={'small ' + (liveAds ? 'mute' : 'err')}>{liveAds ? `After feedback: ${liveAds} live sponsor ad${liveAds > 1 ? 's' : ''} with “Corner popup” ticked.` : 'After feedback: no live sponsor ad has “Corner popup” ticked yet.'}</p>}
    {(p.mode === 'feedback' || p.mode === 'message') && <>
      <label className="f">Title<input value={p.title} maxLength={70} onChange={(e) => up('title', e.target.value)} /></label>
      <label className="f">Text<textarea value={p.text} maxLength={180} onChange={(e) => up('text', e.target.value)} /></label>
    </>}
    {(p.mode === 'quote' || (p.mode === 'feedback' && p.afterFeedback === 'quote')) && <label className="f">Trading quotes (one per line: quote — author). A random one is shown each time.<textarea rows={6} value={p.quotes} onChange={(e) => up('quotes', e.target.value)} /></label>}
    {p.mode === 'feedback' && p.afterFeedback === 'message' && <>
      <label className="f">Notice title (after feedback)<input value={p.nTitle} maxLength={70} onChange={(e) => up('nTitle', e.target.value)} /></label>
      <label className="f">Notice text<textarea value={p.nText} maxLength={180} onChange={(e) => up('nText', e.target.value)} /></label>
    </>}
    {(p.mode === 'message' || (p.mode === 'feedback' && p.afterFeedback === 'message')) && <div className="grid2">
      <label className="f">Button text<input value={p.cta} maxLength={30} onChange={(e) => up('cta', e.target.value)} /></label>
      <label className="f">Button link (https://… or /pricing)<input value={p.link} onChange={(e) => up('link', e.target.value)} /></label>
      <label className="f">Image URL (optional, https://…)<input value={p.image} onChange={(e) => up('image', e.target.value)} /></label>
    </div>}
    <p className="mute small">Closing the popup hides it until the person logs in again (visitors who are not logged in: for 1 day). Anyone who sends feedback is not asked again for 90 days. Admins never see it automatically; use “Save and preview”. Saving shows the popup again to people who closed an older one.</p>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn pri" type="submit">Save popup</button>{p.mode !== 'off' && <button className="btn" type="button" onClick={() => submit(true)}>Save and preview</button>}</div>
  </form>);
}
