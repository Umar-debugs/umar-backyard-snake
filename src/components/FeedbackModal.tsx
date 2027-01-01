import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  Bug,
  Check,
  Copy,
  Heart,
  Lightbulb,
  Lock,
  LogOut,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteFeedbackItem,
  FEEDBACK_MESSAGE_MAX,
  FeedbackEntry,
  FeedbackStatus,
  FeedbackType,
  fetchFeedbackList,
  getCooldownRemainingMs,
  submitFeedback,
  updateFeedbackStatus,
} from '../lib/feedback';
import { ADMIN_EMAIL, auth, googleProvider } from '../lib/firebase';

interface FeedbackModalProps {
  currentLevel: number;
  frameBg: string;
  initialTab?: 'send' | 'admin';
  onClose: () => void;
}

const TYPE_OPTIONS: {
  id: FeedbackType;
  label: string;
  Icon: typeof Bug;
  activeClass: string;
}[] = [
  { id: 'bug', label: 'Bug', Icon: Bug, activeClass: 'bg-[#8A2E25] border-[#FF9E80] text-[#FFF6DE]' },
  { id: 'idea', label: 'Idea', Icon: Lightbulb, activeClass: 'bg-[#4E8F2E] border-[#B9F68E] text-[#FFF6DE]' },
  { id: 'love', label: 'Love it', Icon: Heart, activeClass: 'bg-[#7A3B69] border-[#FFAEDF] text-[#FFF6DE]' },
];

const STATUS_BADGE: Record<FeedbackStatus, string> = {
  new: 'bg-[#E8A92E] text-[#261408]',
  reviewed: 'bg-[#4E8F2E] text-[#FFF6DE]',
  archived: 'bg-[#4A3B2C] text-[#D8C5AF]',
};

function formatFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.toLowerCase().includes('quota exceeded')) {
    return 'Daily feedback quota reached—please try again tomorrow.';
  }
  if (raw.toLowerCase().includes('offline') || raw.toLowerCase().includes('network')) {
    return 'You appear to be offline. Check your connection and try again.';
  }
  if (raw.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains to sign in here.`;
  }
  if (raw.toLowerCase().includes('permission')) {
    return 'Could not complete request (permission denied).';
  }
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed.error) return parsed.error;
    } catch {
      // Fall through to generic message
    }
  }
  return raw || 'Something went wrong—please try again.';
}

export function FeedbackModal({
  currentLevel,
  frameBg,
  initialTab = 'send',
  onClose,
}: FeedbackModalProps) {
  const [tab, setTab] = useState<'send' | 'admin'>(initialTab);

  // Player form state (anonymous)
  const [type, setType] = useState<FeedbackType>('bug');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Admin inbox state (Google Sign-In restricted to ADMIN_EMAIL)
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authLoading, setAuthLoading] = useState(true);
  const [items, setItems] = useState<FeedbackEntry[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | FeedbackStatus>('all');
  const [copied, setCopied] = useState(false);

  const isAdmin =
    Boolean(user) &&
    user?.emailVerified === true &&
    user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
    });
    return unsub;
  }, []);

  const loadItems = async () => {
    setLoadingList(true);
    setAdminError(null);
    try {
      const list = await fetchFeedbackList();
      setItems(list);
    } catch (err) {
      setAdminError(formatFriendlyError(err));
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (tab === 'admin' && isAdmin) {
      void loadItems();
    }
  }, [tab, isAdmin]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.status === filter);
  }, [items, filter]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Silent honeypot trip for simple bots
    if (honeypot.trim().length > 0) {
      setSent(true);
      setMessage('');
      return;
    }

    const trimmed = message.trim();
    if (!trimmed) {
      setFormError('Please type a quick note before sending.');
      return;
    }

    const remaining = getCooldownRemainingMs();
    if (remaining > 0) {
      setFormError(`Please wait ${Math.ceil(remaining / 1000)}s before sending another note.`);
      return;
    }

    setSubmitting(true);
    try {
      await submitFeedback({
        type,
        message: trimmed,
        level: currentLevel,
      });
      setSent(true);
      setMessage('');
    } catch (err) {
      setFormError(formatFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignIn = async () => {
    setAdminError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAdminError(formatFriendlyError(err));
    }
  };

  const handleSignOut = async () => {
    setAdminError(null);
    setItems([]);
    try {
      await signOut(auth);
    } catch (err) {
      setAdminError(formatFriendlyError(err));
    }
  };

  const handleStatusChange = async (id: string, nextStatus: FeedbackStatus) => {
    setAdminError(null);
    try {
      await updateFeedbackStatus(id, nextStatus);
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item)));
    } catch (err) {
      setAdminError(formatFriendlyError(err));
    }
  };

  const handleDelete = async (id: string) => {
    setAdminError(null);
    try {
      await deleteFeedbackItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setAdminError(formatFriendlyError(err));
    }
  };

  const handleCopyAll = async () => {
    const lines = filteredItems.map((item) => {
      const dateStr = item.createdAt
        ? item.createdAt.toISOString().slice(0, 10)
        : 'unknown-date';
      return `[${item.type.toUpperCase()} | ${item.status}] (${dateStr}, Lv ${item.level}, ${item.device}, ${item.screen})\n${item.message}`;
    });
    const text = lines.length > 0 ? lines.join('\n\n---\n\n') : 'No feedback entries yet.';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setAdminError('Clipboard blocked—select and copy the entries manually.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D140A]/82 p-3 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-label="Game feedback"
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-[440px] flex-col overflow-hidden rounded-[4px] retro-panel-border"
        style={{ backgroundColor: frameBg }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#1E1208] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <h2 className="font-pixel text-sm text-[#FFE082] sm:text-base">
              {tab === 'send' ? 'Feedback' : 'Owner Inbox'}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {(isAdmin || initialTab === 'admin' || tab === 'admin') && (
              <button
                type="button"
                onClick={() => setTab((t) => (t === 'send' ? 'admin' : 'send'))}
                title={tab === 'send' ? 'Owner Inbox (Admin)' : 'Back to Feedback Form'}
                aria-label={tab === 'send' ? 'Open owner inbox' : 'Back to feedback form'}
                className={`flex h-8 cursor-pointer items-center gap-1 rounded-sm px-2 font-retro text-base leading-none retro-panel-border transition-colors ${
                  tab === 'admin'
                    ? 'bg-[#4A3B7A] text-[#FFE082]'
                    : 'bg-[#3E2411] text-[#D8C2A2] hover:bg-[#523018]'
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tab === 'send' ? 'Owner' : 'Form'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close feedback"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm bg-[#6E4220] text-[#FFF3D6] retro-panel-border hover:bg-[#824F27]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'send' ? (
            sent ? (
              <div className="flex flex-col items-center gap-3 py-5 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#1E1208] bg-[#4E8F2E] text-[#FFF6DE]">
                  <Check className="h-6 w-6" />
                </div>
                <p className="font-pixel text-sm text-[#FFE082]">Thanks for sharing!</p>
                <p className="font-retro text-lg leading-tight text-[#E8CFA8]">
                  Your note was saved privately so we can make Backyard Snake even better.
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSent(false);
                      setFormError(null);
                    }}
                    className="font-retro cursor-pointer rounded-sm bg-[#3E2411] px-3.5 py-1.5 text-lg leading-none text-[#FFF3D6] retro-panel-border hover:bg-[#523018]"
                  >
                    Send Another
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="font-pixel cursor-pointer rounded-sm border-[3px] border-[#261408] bg-[#E8A92E] px-4 py-1.5 text-xs text-[#261408] retro-btn-shadow hover:bg-[#F5BC42]"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                {/* Category pills */}
                <div className="grid grid-cols-3 gap-2">
                  {TYPE_OPTIONS.map(({ id, label, Icon, activeClass }) => {
                    const active = type === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          if (id !== type) {
                            setType(id);
                            setMessage('');
                            setFormError(null);
                          }
                        }}
                        className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-[3px] border-2 px-2 py-2 font-retro text-lg leading-none transition-colors ${
                          active
                            ? activeClass
                            : 'border-[#3C2615] bg-[#2B190C] text-[#C9A882] hover:text-[#FFF2D4]'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Honeypot anti-bot field */}
                <input
                  type="text"
                  name="website"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                />

                {/* Message input */}
                <div className="flex flex-col gap-1">
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value.slice(0, FEEDBACK_MESSAGE_MAX))}
                    rows={4}
                    maxLength={FEEDBACK_MESSAGE_MAX}
                    placeholder={
                      type === 'bug'
                        ? 'What went wrong? (e.g. sound, controls, phone model...)'
                        : type === 'idea'
                          ? 'What would make this game more fun?'
                          : 'Share a quick note about what you liked!'
                    }
                    className="w-full resize-none rounded-[3px] border-2 border-[#1E1208] bg-[#23140A] px-3 py-2 font-retro text-lg leading-snug text-[#FFF6DE] placeholder:text-[#8E7358] focus:border-[#FFE082] focus:outline-none"
                  />
                  <div className="flex items-center justify-between font-retro text-sm leading-none text-[#D8C2A2]">
                    <span>No name or email needed · Level &amp; screen size attached</span>
                    <span className="tabular-nums">
                      {message.length}/{FEEDBACK_MESSAGE_MAX}
                    </span>
                  </div>
                </div>

                {formError && (
                  <p className="rounded-[2px] border border-[#B71C1C]/70 bg-[#3B1714] px-2.5 py-1.5 font-retro text-base leading-tight text-[#FFAB91]">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="font-pixel flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm border-[3px] border-[#261408] bg-[#E8A92E] px-4 py-2.5 text-xs text-[#261408] retro-btn-shadow hover:bg-[#F5BC42] disabled:cursor-default disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? 'Sending...' : 'Send Feedback'}
                </button>
              </form>
            )
          ) : authLoading ? (
            <p className="py-6 text-center font-retro text-lg text-[#E8CFA8]">
              Checking sign-in...
            </p>
          ) : !user ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <Lock className="h-7 w-7 text-[#FFE082]" />
              <p className="font-retro text-lg leading-tight text-[#E8CFA8]">
                Sign in with the owner Google account to read and manage player feedback.
              </p>
              {adminError && (
                <p className="w-full rounded-[2px] border border-[#B71C1C]/70 bg-[#3B1714] px-2.5 py-1.5 font-retro text-base leading-tight text-[#FFAB91]">
                  {adminError}
                </p>
              )}
              <button
                type="button"
                onClick={handleSignIn}
                className="font-pixel cursor-pointer rounded-sm border-[3px] border-[#261408] bg-[#E8A92E] px-4 py-2 text-xs text-[#261408] retro-btn-shadow hover:bg-[#F5BC42]"
              >
                Sign in with Google
              </button>
            </div>
          ) : !isAdmin ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <p className="font-pixel text-xs text-[#FFAB91]">Owner Access Only</p>
              <p className="font-retro text-lg leading-tight text-[#E8CFA8]">
                Signed in as {user.email}. Only the game owner can read feedback.
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className="font-retro flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#6E4220] px-3 py-1.5 text-lg text-[#FFF3D6] retro-panel-border hover:bg-[#824F27]"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {/* Admin toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {(['all', 'new', 'reviewed', 'archived'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setFilter(statusKey)}
                      className={`cursor-pointer rounded-[2px] border px-2 py-0.5 font-retro text-base leading-none capitalize ${
                        filter === statusKey
                          ? 'border-[#FFE082] bg-[#8C4B20] text-[#FFF6DE]'
                          : 'border-[#3C2615] bg-[#2B190C] text-[#C9A882]'
                      }`}
                    >
                      {statusKey}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleCopyAll}
                    title="Copy visible feedback to paste into chat"
                    className="flex cursor-pointer items-center gap-1 rounded-[2px] bg-[#4E8F2E] px-2 py-1 font-retro text-sm leading-none text-[#FFF6DE] retro-panel-border hover:brightness-110"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy All'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadItems()}
                    aria-label="Refresh feedback"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[2px] bg-[#3E2411] text-[#FFF3D6] retro-panel-border hover:bg-[#523018]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    aria-label="Sign out"
                    title="Sign out"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[2px] bg-[#3E2411] text-[#FFF3D6] retro-panel-border hover:bg-[#523018]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {adminError && (
                <p className="rounded-[2px] border border-[#B71C1C]/70 bg-[#3B1714] px-2.5 py-1.5 font-retro text-base leading-tight text-[#FFAB91]">
                  {adminError}
                </p>
              )}

              {loadingList ? (
                <p className="py-6 text-center font-retro text-lg text-[#E8CFA8]">
                  Loading feedback...
                </p>
              ) : filteredItems.length === 0 ? (
                <p className="py-6 text-center font-retro text-lg text-[#C9A882]">
                  No feedback entries here yet.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {filteredItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-1.5 rounded-[3px] border border-[#3C2615] bg-[#23140A] p-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-pixel text-[10px] uppercase text-[#FFE082]">
                            {item.type}
                          </span>
                          <span
                            className={`rounded-[2px] px-1.5 py-0.5 font-retro text-xs leading-none uppercase ${STATUS_BADGE[item.status]}`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <span className="font-retro text-xs leading-none text-[#B89F80]">
                          {item.createdAt ? item.createdAt.toLocaleDateString() : ''} · Lv {item.level} ·{' '}
                          {item.device} ({item.screen})
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap break-words font-retro text-base leading-snug text-[#FFF6DE]">
                        {item.message}
                      </p>
                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                        {item.status !== 'reviewed' && (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(item.id, 'reviewed')}
                            className="cursor-pointer rounded-[2px] border border-[#3C2615] bg-[#3B5E28] px-2 py-0.5 font-retro text-sm leading-none text-[#FFF6DE] hover:brightness-110"
                          >
                            Reviewed
                          </button>
                        )}
                        {item.status !== 'archived' && (
                          <button
                            type="button"
                            onClick={() => void handleStatusChange(item.id, 'archived')}
                            className="cursor-pointer rounded-[2px] border border-[#3C2615] bg-[#4A3B2C] px-2 py-0.5 font-retro text-sm leading-none text-[#E8CFA8] hover:brightness-110"
                          >
                            Archive
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          aria-label="Delete feedback"
                          className="flex cursor-pointer items-center justify-center rounded-[2px] border border-[#3C2615] bg-[#5C231D] p-1 text-[#FFAB91] hover:brightness-110"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
