'use client';
import { PublicShell } from '@/components/public';
import { useApp } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { initials } from '@/lib/format';

const safeUrl = (u: string) => (/^https?:\/\/[^\s"<>]+$/i.test(u || '') ? u : '');
export default function Developer() {
  const { config } = useApp(); const { t } = useT(); const d = config.cms.dev;
  const links = [['Website', safeUrl(d.website)], ['GitHub', safeUrl(d.github)], ['LinkedIn', safeUrl(d.linkedin)]].filter((x) => x[1]);
  return (
    <PublicShell><section className="band"><div className="wrap" style={{ maxWidth: 760 }}>
      <h1 style={{ marginBottom: 18 }}>{t('About the developer')}</h1>
      {!d.name ? <p className="mute" style={{ fontSize: 17 }}>{t('Developer details coming soon.')}</p> :
        <div className="card devcard"><div className="dav" aria-hidden="true">{initials(d.name)}</div><div>
          <h2>{d.name}</h2>{d.role && <p className="mute" style={{ margin: '4px 0 12px' }}>{d.role}</p>}
          {d.bio && <p style={{ whiteSpace: 'pre-line' }}>{d.bio}</p>}
          {links.length > 0 && <div className="chips">{links.map((x) => <a key={x[0]} className="chip" href={x[1]} target="_blank" rel="noopener noreferrer">{x[0]}</a>)}</div>}
          {d.email && <p className="small" style={{ margin: '12px 0 0' }}>Email: <b>{d.email}</b></p>}
        </div></div>}
    </div></section></PublicShell>
  );
}
