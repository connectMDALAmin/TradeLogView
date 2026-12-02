'use client';
// Admin: permanently delete a member and everything stored about them.
import { collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { auth, db } from './firebase';

const SUBS = ['trades', 'journal', 'imports', 'playbooks', 'logins'];
const BY_FIELD: [string, string][] = [['refcodes', 'uid'], ['loginLog', 'userId'], ['referrals', 'referrerUid'], ['accessLog', 'userId'], ['requests', 'userId'], ['tickets', 'userId'], ['errorLog', 'uid']];

export type DeleteResult = { docs: number; login: 'deleted' | 'not_configured' | 'failed'; loginMsg?: string };

/** Deletes the sign-in first (so the person can't recreate a profile), then every document about them. */
export async function deleteMember(uid: string): Promise<DeleteResult> {
  let login: DeleteResult['login'] = 'failed', loginMsg = '';
  try {
    const token = await auth.currentUser!.getIdToken();
    const r = await fetch('/api/admin/delete-auth', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify({ uid }) });
    const b = await r.json().catch(() => ({}));
    login = r.ok ? 'deleted' : b.error === 'not_configured' ? 'not_configured' : 'failed'; loginMsg = b.message || '';
  } catch (e: any) { loginMsg = e?.message || ''; }

  let n = 0;
  const del = async (path: string, id: string) => { await deleteDoc(doc(db, path, id)); n++; };
  for (const s of SUBS) { const q = await getDocs(collection(db, 'users', uid, s)); for (const d of q.docs) await del(`users/${uid}/${s}`, d.id); }
  for (const [c, f] of BY_FIELD) { const q = await getDocs(query(collection(db, c), where(f, '==', uid))); for (const d of q.docs) await del(c, d.id); }
  try { await del('referrals', uid); } catch {}
  await del('users', uid);
  return { docs: n, login, loginMsg };
}
