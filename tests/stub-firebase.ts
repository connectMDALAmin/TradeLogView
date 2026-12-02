// Tests never talk to Firebase: every SDK function used by lib/ is a harmless stub.
const noop = (..._a: unknown[]): any => ({});
export const initializeApp = noop, getApps = () => [], getApp = noop, getAuth = noop, getFirestore = noop;
export const doc = noop, getDoc = async () => ({ exists: () => false, data: () => ({}) }), setDoc = async () => {}, updateDoc = async () => {};
export const initializeAppCheck = noop; export class ReCaptchaEnterpriseProvider { constructor(_k: string) {} }
export const addDoc = async () => ({}), collection = noop;
export const sendEmailVerification = async () => {};
