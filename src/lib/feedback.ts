import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

export type FeedbackType = 'bug' | 'idea' | 'love';
export type FeedbackStatus = 'new' | 'reviewed' | 'archived';

// Synced verbatim with firebase-blueprint.json & firestore.rules
export const FEEDBACK_MESSAGE_MIN = 1;
export const FEEDBACK_MESSAGE_MAX = 500;
export const FEEDBACK_SCREEN_PATTERN = /^[0-9]{2,5}x[0-9]{2,5}$/;
export const FEEDBACK_DEVICE_MAX = 64;
export const FEEDBACK_COLLECTION = 'feedback';
export const FEEDBACK_COOLDOWN_MS = 15_000;
const COOLDOWN_KEY = 'backyard-snake:feedback-last-sent';

export interface FeedbackEntry {
  id: string;
  type: FeedbackType;
  message: string;
  level: number;
  screen: string;
  device: string;
  status: FeedbackStatus;
  createdAt: Date | null;
}

export function getCoarseDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Unknown';
  const ua = navigator.userAgent || '';
  let os = 'Desktop';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'Mac';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/CriOS|Chrome/i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
  else if (/FxiOS|Firefox/i.test(ua)) browser = 'Firefox';
  else if (/Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua)) browser = 'Safari';

  return `${os} ${browser}`.slice(0, FEEDBACK_DEVICE_MAX);
}

export function getViewportLabel(): string {
  if (typeof window === 'undefined') return '00x00';
  const w = Math.max(10, Math.min(99999, Math.round(window.innerWidth || 0)));
  const h = Math.max(10, Math.min(99999, Math.round(window.innerHeight || 0)));
  const raw = `${w}x${h}`;
  return FEEDBACK_SCREEN_PATTERN.test(raw) ? raw : '375x667';
}

export function getCooldownRemainingMs(): number {
  try {
    const raw = Number(localStorage.getItem(COOLDOWN_KEY) || '0');
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return Math.max(0, FEEDBACK_COOLDOWN_MS - (Date.now() - raw));
  } catch {
    return 0;
  }
}

export async function submitFeedback(params: {
  type: FeedbackType;
  message: string;
  level: number;
}): Promise<void> {
  const cleanedMessage = params.message.trim().slice(0, FEEDBACK_MESSAGE_MAX);
  if (cleanedMessage.length < FEEDBACK_MESSAGE_MIN) {
    throw new Error('Please write a short message first.');
  }

  const safeLevel = Math.max(1, Math.min(999, Math.floor(params.level || 1)));
  const docRef = doc(collection(db, FEEDBACK_COLLECTION));
  const path = `${FEEDBACK_COLLECTION}/${docRef.id}`;

  try {
    await setDoc(docRef, {
      type: params.type,
      message: cleanedMessage,
      level: safeLevel,
      screen: getViewportLabel(),
      device: getCoarseDeviceLabel(),
      status: 'new' as FeedbackStatus,
      createdAt: serverTimestamp(),
    });
    try {
      localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
    } catch {
      // Ignore storage quota errors
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchFeedbackList(): Promise<FeedbackEntry[]> {
  try {
    const q = query(
      collection(db, FEEDBACK_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt;
      return {
        id: d.id,
        type: (data.type as FeedbackType) || 'idea',
        message: String(data.message || ''),
        level: Number(data.level || 1),
        screen: String(data.screen || ''),
        device: String(data.device || ''),
        status: (data.status as FeedbackStatus) || 'new',
        createdAt: ts instanceof Timestamp ? ts.toDate() : null,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, FEEDBACK_COLLECTION);
  }
}

export async function updateFeedbackStatus(id: string, status: FeedbackStatus): Promise<void> {
  const path = `${FEEDBACK_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, FEEDBACK_COLLECTION, id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFeedbackItem(id: string): Promise<void> {
  const path = `${FEEDBACK_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, FEEDBACK_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
