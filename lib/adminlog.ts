'use client';
// Admin activity log: who on the team did what, and when. Readable by admins only.
import { addDoc, collection } from 'firebase/firestore';
import { auth, db } from './firebase';

export type AdminLog = { id?: string; by: string; byName: string; action: string; target?: string; targetName?: string; detail?: string; at: number };
export function logAdmin(byName: string, action: string, target?: { uid?: string; name?: string }, detail?: string) {
  const uid = auth.currentUser?.uid; if (!uid) return;
  addDoc(collection(db, 'adminLog'), { by: uid, byName, action, target: target?.uid || '', targetName: target?.name || '', detail: (detail || '').slice(0, 300), at: Date.now() }).catch(() => {});
}
