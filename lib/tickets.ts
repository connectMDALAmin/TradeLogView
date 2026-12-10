'use client';
import { useEffect, useState } from 'react';
import { addDoc, arrayUnion, collection, doc, onSnapshot, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { db } from './firebase';

export type TMsg = { from: 'user' | 'admin'; name: string; text: string; at: number };
export type Ticket = { id: string; userId: string; userEmail: string; userName: string; subject: string; category: string; status: 'open' | 'answered' | 'closed'; at: number; updatedAt: number; msgs: TMsg[]; unreadUser?: boolean; unreadAdmin?: boolean; assignee?: string; assigneeName?: string };
export const TICKET_CATS = ['Account & login', 'Payment & plan', 'IB partner', 'CSV import', 'Bug / something broken', 'Feature request', 'Other'];
export const STATUS_LABEL: Record<string, string> = { open: 'Open', answered: 'Answered', closed: 'Closed' };

/** Live list of tickets: the user's own, or every ticket for admins. */
export function useTickets(uid: string | null | undefined, admin = false) {
  const [list, setList] = useState<Ticket[]>([]); const [err, setErr] = useState('');
  useEffect(() => {
    if (!uid) { setList([]); return; }
    const q = admin ? query(collection(db, 'tickets'), orderBy('updatedAt', 'desc')) : query(collection(db, 'tickets'), where('userId', '==', uid));
    return onSnapshot(q, (s) => { const o: Ticket[] = []; s.forEach((d) => o.push({ ...(d.data() as Ticket), id: d.id })); setList(o.sort((a, b) => b.updatedAt - a.updatedAt)); setErr(''); }, (e) => setErr(e.message));
  }, [uid, admin]);
  return { list, err };
}

export async function createTicket(t: { userId: string; userEmail: string; userName: string; subject: string; category: string; text: string }) {
  const n = Date.now();
  const r = await addDoc(collection(db, 'tickets'), { userId: t.userId, userEmail: t.userEmail, userName: t.userName, subject: t.subject, category: t.category, status: 'open', at: n, updatedAt: n, unreadAdmin: true, unreadUser: false, msgs: [{ from: 'user', name: t.userName, text: t.text, at: n }] });
  return r.id;
}
export async function replyTicket(id: string, msg: TMsg, asAdmin: boolean) {
  await updateDoc(doc(db, 'tickets', id), asAdmin
    ? { msgs: arrayUnion(msg), status: 'answered', updatedAt: msg.at, unreadUser: true, unreadAdmin: false }
    : { msgs: arrayUnion(msg), status: 'open', updatedAt: msg.at, unreadAdmin: true, unreadUser: false });
}
export const setTicketStatus = (id: string, status: Ticket['status']) => updateDoc(doc(db, 'tickets', id), { status, updatedAt: Date.now() });
export const markRead = (id: string, asAdmin: boolean) => updateDoc(doc(db, 'tickets', id), asAdmin ? { unreadAdmin: false } : { unreadUser: false });
