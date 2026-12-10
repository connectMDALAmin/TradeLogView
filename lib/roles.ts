// Staff roles. Admin = everything; Moderator = support and light user actions; Viewer = read-only dashboards.
import type { Profile } from './plans';

export type Role = 'user' | 'admin' | 'moderator' | 'viewer';
export const STAFF: Role[] = ['admin', 'moderator', 'viewer'];
export const ROLE_NAME: Record<Role, string> = { user: 'User', admin: 'Admin', moderator: 'Moderator', viewer: 'Viewer' };
export const ROLE_DESC: Record<Role, string> = {
  user: 'A normal account.',
  admin: 'Everything: users, plans, payments, content, team and settings.',
  moderator: 'Support tickets, feedback, notes, email one user, suspend or verify a user. No payments, plans or deleting.',
  viewer: 'Read-only: dashboards, users and reports. Cannot change anything.',
};

export type Perm = 'view' | 'support' | 'users.light' | 'users.full' | 'billing' | 'content' | 'mail.one' | 'mail.campaign' | 'team' | 'system';
const PERMS: Record<Role, Perm[]> = {
  user: [],
  viewer: ['view'],
  moderator: ['view', 'support', 'users.light', 'mail.one'],
  admin: ['view', 'support', 'users.light', 'users.full', 'billing', 'content', 'mail.one', 'mail.campaign', 'team', 'system'],
};
export const roleOf = (p?: Pick<Profile, 'role'> | null): Role => ((p?.role as Role) || 'user');
export const isStaff = (p?: Pick<Profile, 'role'> | null) => STAFF.includes(roleOf(p));
export const can = (p: Pick<Profile, 'role'> | null | undefined, perm: Perm) => PERMS[roleOf(p)].includes(perm);
