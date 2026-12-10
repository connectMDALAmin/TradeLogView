// Feature switches (Admin → Features & maintenance): turn app sections on for everyone, paying members only,
// staff only (for testing), or off.
import type { Profile, SiteConfig } from './plans';
import { access } from './plans';
import { isStaff } from './roles';

export type FeatureMode = 'all' | 'paid' | 'staff' | 'off';
export const FEATURES: [string, string, string][] = [
  ['ai', 'AI coach', '/app/ai'], ['backtest', 'Backtesting', '/app/backtest'], ['playbooks', 'Playbooks', '/app/playbooks'],
  ['progress', 'Progress tracker', '/app/progress'], ['share', 'Share & mentors', '/app/share'], ['referrals', 'Refer & earn', '/app/referrals'],
];
export const MODE_NAME: Record<FeatureMode, string> = { all: 'Everyone', paid: 'Pro & Ultra only', staff: 'Staff only (testing)', off: 'Off' };

export function featureOn(cfg: SiteConfig, p: Profile | null, key: string) {
  const m = (cfg.features || {})[key] || 'all';
  if (m === 'all') return true;
  if (isStaff(p)) return m !== 'off' || p?.role === 'admin';
  if (m === 'paid') { const a = access(p); return a.active && a.plan !== 'free'; }
  return false;
}
export const featureOfPath = (path: string) => FEATURES.find((f) => path === f[2] || path.startsWith(f[2] + '/'))?.[0];
