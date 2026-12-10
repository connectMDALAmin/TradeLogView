// Signed unsubscribe links, so nobody can unsubscribe someone else by guessing.
import { createHash, createHmac } from 'crypto';
const secret = () => process.env.UNSUB_SECRET || createHash('sha256').update(process.env.FIREBASE_SERVICE_ACCOUNT || 'tlv').digest('hex');
export const unsubSig = (uid: string) => createHmac('sha256', secret()).update('unsub:' + uid).digest('hex').slice(0, 32);
export const unsubUrl = (site: string, uid: string) => `${site}/api/unsub?u=${encodeURIComponent(uid)}&t=${unsubSig(uid)}`;
