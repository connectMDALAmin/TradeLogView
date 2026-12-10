// Server helper: check that the caller of an admin API is signed in and has a staff role.
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { adminApp } from './fbadmin';
import type { Role } from './roles';

export async function staffFrom(req: Request, roles: Role[] = ['admin', 'moderator', 'viewer']) {
  const app = adminApp(); if (!app) return { error: 'not_configured' as const, status: 503 };
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  try {
    const t = await getAuth(app).verifyIdToken(token), db = getFirestore(app), me = await db.doc('users/' + t.uid).get();
    const role = (me.get('role') || 'user') as Role;
    if (!roles.includes(role)) return { error: 'forbidden' as const, status: 403 };
    return { app, db, uid: t.uid, name: (me.get('name') || 'Admin') as string, role };
  } catch { return { error: 'signin' as const, status: 401 }; }
}
