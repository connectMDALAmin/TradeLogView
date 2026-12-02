'use client';
import { useEffect, useState } from 'react';
import { addDoc, collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from './firebase';

/** Every change an admin makes to a user's access is recorded here and shown to both the user and admins. */
export type AccessEvent = {
  id?: string; userId: string; userEmail?: string;
  action: 'approved' | 'rejected' | 'granted' | 'cancelled' | 'renewed' | 'ended' | 'lots' | 'role' | 'reopened';
  plan?: string; via?: string; days?: number; fromPlan?: string; fromEndMs?: number; toEndMs?: number;
  reason?: string; requestId?: string; by: string; at: number;
};
export const ACTION_LABEL: Record<string, string> = {
  approved: 'Request approved', rejected: 'Request rejected', granted: 'Access granted', cancelled: 'Access cancelled',
  renewed: 'IB renewal', ended: 'Access ended', lots: 'IB lots updated', role: 'Role changed', reopened: 'Request reopened',
};
export const ACTION_TONE: Record<string, string> = { approved: 'ok', granted: 'ok', renewed: 'ok', rejected: 'bad', cancelled: 'bad', ended: 'bad', lots: '', role: '', reopened: '' };

export async function logAccess(e: AccessEvent) {
  const clean = Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined && v !== ''));
  await addDoc(collection(db, 'accessLog'), clean);
}

/** Live access history for one user (or every user when uid is null and the caller is an admin). */
export function useAccessLog(uid: string | null | undefined) {
  const [list, setList] = useState<AccessEvent[]>([]);
  useEffect(() => {
    if (!uid) { setList([]); return; }
    return onSnapshot(query(collection(db, 'accessLog'), where('userId', '==', uid)), (s) => {
      const o: AccessEvent[] = []; s.forEach((d) => o.push({ ...(d.data() as AccessEvent), id: d.id })); setList(o.sort((a, b) => b.at - a.at));
    }, () => setList([]));
  }, [uid]);
  return list;
}
