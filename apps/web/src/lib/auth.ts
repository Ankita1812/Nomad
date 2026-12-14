export type AuthProviderType = 'email' | 'google' | 'apple' | 'demo';

export interface StoredAuthAccount {
  userId: string;
  email: string;
  travelerName: string;
  publicHandle: string;
  passwordHash: string;
  salt: string;
  authProvider: AuthProviderType;
  homeCityId?: string;
  createdAt: string;
}

export interface AuthSession {
  userId: string;
  email: string;
  travelerName: string;
  publicHandle: string;
  authProvider: AuthProviderType;
  signedInAt: string;
}

export interface AuthResult {
  ok: boolean;
  session?: AuthSession;
  error?: string;
  field?: 'email' | 'password' | 'confirmPassword' | 'travelerName' | 'publicHandle' | 'identifier' | 'consent';
}

const ACCOUNTS_KEY = 'nomad_auth_accounts_v1';
const SESSION_KEY = 'nomad_auth_session_v1';
const ACTIVE_SESSIONS_KEY = 'nomad_active_sessions_v1';

const RESERVED_HANDLES = new Set([
  'admin',
  'administrator',
  'api',
  'auth',
  'demo',
  'explore',
  'friends',
  'insights',
  'login',
  'logout',
  'nomad',
  'onboarding',
  'profile',
  'root',
  'settings',
  'signin',
  'signup',
  'support',
  'system',
  'timeline',
  'universe',
  'user',
  'wrapped',
]);

export function normalizePublicHandle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]/g, '');
}

export function suggestHandleFromName(travelerName: string): string {
  const base = travelerName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .replace(/\.{2,}/g, '.')
    .slice(0, 24);
  if (!base || base.length < 3) {
    return `nomad.${Math.floor(100 + Math.random() * 900)}`;
  }
  return RESERVED_HANDLES.has(base) ? `${base}.traveler` : base;
}

export function validateTravelerName(raw: string): string | null {
  const clean = raw.trim();
  if (!clean) return 'Please enter your Traveler Name.';
  if (clean.length < 2) return 'Traveler Name must be at least 2 characters.';
  if (clean.length > 60) return 'Traveler Name must be 60 characters or fewer.';
  return null;
}

export function validatePublicHandle(raw: string): string | null {
  const clean = normalizePublicHandle(raw);
  if (!clean) return 'Please choose a Username.';
  if (clean.length < 3) return 'Username must be at least 3 characters.';
  if (clean.length > 30) return 'Username must be 30 characters or fewer.';
  if (!/^[a-z0-9][a-z0-9._-]*[a-z0-9]$/.test(clean)) {
    return 'Use lowercase letters, numbers, dots, underscores, or hyphens (must start and end with a letter or number).';
  }
  if (/([._-])\1/.test(clean)) {
    return 'Avoid consecutive dots, underscores, or hyphens in your Username.';
  }
  if (RESERVED_HANDLES.has(clean)) {
    return `"@${clean}" is reserved. Please pick another Username.`;
  }
  return null;
}

const GMAIL_TYPO_DOMAINS = new Set([
  'gmal.com',
  'gmial.com',
  'gmil.com',
  'gnail.com',
  'gmaill.com',
  'gamil.com',
  'gimail.com',
  'gmail.co',
  'gmail.cm',
  'gmail.con',
  'gmail.om',
  'gmail.cmo',
  'googlemail.co',
]);

export function validateGmailRules(cleanEmail: string): string | null {
  const [localRaw = '', domain = ''] = cleanEmail.split('@');
  if (GMAIL_TYPO_DOMAINS.has(domain)) {
    return `Did you mean "${localRaw}@gmail.com"? Please fix the Gmail domain spelling.`;
  }
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const baseLocal = localRaw.split('+')[0];
    if (baseLocal.length < 4 || baseLocal.length > 30) {
      return 'Gmail usernames must be between 4 and 30 characters before @gmail.com.';
    }
    if (baseLocal.startsWith('.') || baseLocal.endsWith('.') || baseLocal.includes('..')) {
      return 'Gmail addresses cannot start or end with a dot or contain consecutive dots (..).';
    }
    if (!/^[a-z0-9.]+$/.test(baseLocal)) {
      return 'Gmail addresses can only contain letters (a–z), numbers (0–9), and periods (.).';
    }
  }
  return null;
}

export function validateEmail(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return 'Please enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    return 'Please enter a valid email address.';
  }
  const gmailIssue = validateGmailRules(clean);
  if (gmailIssue) return gmailIssue;
  return null;
}

export function validateGmailAddress(raw: string): string | null {
  const basic = validateEmail(raw);
  if (basic) return basic;
  const clean = raw.trim().toLowerCase();
  const domain = clean.split('@')[1] ?? '';
  if (domain !== 'gmail.com' && domain !== 'googlemail.com') {
    return 'Please enter a valid @gmail.com address for Google / Gmail sign-in.';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Please enter a password.';
  if (password.length < 8) return 'Password must be at least 8 characters.';
  return null;
}

export function getPasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3;
  label: string;
} {
  if (!password) return { score: 0, label: '' };
  let points = 0;
  if (password.length >= 8) points += 1;
  if (password.length >= 12) points += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) points += 1;
  if (/\d/.test(password)) points += 1;
  if (/[^a-zA-Z0-9]/.test(password)) points += 1;

  if (points <= 1) return { score: 1, label: 'Weak' };
  if (points <= 3) return { score: 2, label: 'Good' };
  return { score: 3, label: 'Strong' };
}

function generateSalt(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function hashPassword(password: string, salt: string): Promise<string> {
  const payload = `${salt}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback for non-secure contexts where SubtleCrypto is unavailable
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payload.length; i += 1) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return `fb-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function getStoredAccounts(): StoredAuthAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAuthAccount[]) : [];
  } catch {
    return [];
  }
}

function saveStoredAccounts(accounts: StoredAuthAccount[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function getActiveAuthSessions(): AuthSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AuthSession[]) : [];
  } catch {
    return [];
  }
}

function saveActiveAuthSessions(sessions: AuthSession[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AuthSession;
      if (parsed && parsed.userId && parsed.email) {
        return parsed;
      }
    }
    const activeList = getActiveAuthSessions();
    if (activeList[0]) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(activeList[0]));
      return activeList[0];
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      const prev = getActiveAuthSessions().filter((s) => s.userId !== session.userId);
      saveActiveAuthSessions([session, ...prev]);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function logoutSingleAuthSession(userId?: string): AuthSession | null {
  if (typeof window === 'undefined') return null;
  const current = getAuthSession();
  const targetId = userId || current?.userId;
  const remaining = targetId
    ? getActiveAuthSessions().filter((s) => s.userId !== targetId)
    : [];
  saveActiveAuthSessions(remaining);

  if (!targetId || current?.userId === targetId) {
    const next = remaining[0] ?? null;
    if (next) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
    return next;
  }
  return current;
}

export function switchActiveAuthSession(userId: string): AuthSession | null {
  if (typeof window === 'undefined') return null;
  const found = getActiveAuthSessions().find((s) => s.userId === userId);
  if (!found) return null;
  saveAuthSession(found);
  return found;
}

export function isHandleAvailable(rawHandle: string, excludeUserId?: string): boolean {
  const clean = normalizePublicHandle(rawHandle);
  if (!clean || validatePublicHandle(clean)) return false;
  const accounts = getStoredAccounts();
  return !accounts.some(
    (acc) => acc.publicHandle.toLowerCase() === clean && acc.userId !== excludeUserId
  );
}

export function isEmailRegistered(rawEmail: string): boolean {
  const clean = rawEmail.trim().toLowerCase();
  if (!clean) return false;
  return getStoredAccounts().some((acc) => acc.email.toLowerCase() === clean);
}

export interface RegisterAccountInput {
  travelerName: string;
  publicHandle: string;
  email: string;
  password: string;
  homeCityId?: string;
  authProvider?: AuthProviderType;
}

export async function registerLocalAccount(input: RegisterAccountInput): Promise<AuthResult> {
  const travelerError = validateTravelerName(input.travelerName);
  if (travelerError) return { ok: false, error: travelerError, field: 'travelerName' };

  const cleanHandle = normalizePublicHandle(input.publicHandle);
  const handleError = validatePublicHandle(cleanHandle);
  if (handleError) return { ok: false, error: handleError, field: 'publicHandle' };

  const emailError = validateEmail(input.email);
  if (emailError) return { ok: false, error: emailError, field: 'email' };

  const passwordError = validatePassword(input.password);
  if (passwordError) return { ok: false, error: passwordError, field: 'password' };

  const cleanEmail = input.email.trim().toLowerCase();
  const cleanTraveler = input.travelerName.trim();
  const accounts = getStoredAccounts();

  if (accounts.some((acc) => acc.email.toLowerCase() === cleanEmail)) {
    return {
      ok: false,
      error: 'An account with this email already exists. Try logging in instead.',
      field: 'email',
    };
  }

  if (accounts.some((acc) => acc.publicHandle.toLowerCase() === cleanHandle)) {
    return {
      ok: false,
      error: `Username "@${cleanHandle}" is already taken. Please choose another.`,
      field: 'publicHandle',
    };
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(input.password, salt);
  const userId = `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  const newAccount: StoredAuthAccount = {
    userId,
    email: cleanEmail,
    travelerName: cleanTraveler,
    publicHandle: cleanHandle,
    passwordHash,
    salt,
    authProvider: input.authProvider ?? 'email',
    homeCityId: input.homeCityId,
    createdAt: now,
  };

  saveStoredAccounts([newAccount, ...accounts]);

  const session: AuthSession = {
    userId,
    email: cleanEmail,
    travelerName: cleanTraveler,
    publicHandle: cleanHandle,
    authProvider: newAccount.authProvider,
    signedInAt: now,
  };
  saveAuthSession(session);

  return { ok: true, session };
}

export async function authenticateLocalAccount(
  identifier: string,
  password: string
): Promise<AuthResult> {
  const cleanId = identifier.trim().toLowerCase();
  if (!cleanId) {
    return { ok: false, error: 'Enter your email address or @username.', field: 'identifier' };
  }
  if (!password) {
    return { ok: false, error: 'Please enter your password.', field: 'password' };
  }

  const accounts = getStoredAccounts();
  const handleCandidate = normalizePublicHandle(cleanId);

  const account = accounts.find(
    (acc) =>
      acc.email.toLowerCase() === cleanId ||
      acc.publicHandle.toLowerCase() === handleCandidate
  );

  if (!account) {
    return {
      ok: false,
      error: 'No NOMAD account found for that email or username.',
      field: 'identifier',
    };
  }

  const candidateHash = await hashPassword(password, account.salt);
  if (candidateHash !== account.passwordHash) {
    return {
      ok: false,
      error: 'Incorrect password. Please try again.',
      field: 'password',
    };
  }

  const session: AuthSession = {
    userId: account.userId,
    email: account.email,
    travelerName: account.travelerName,
    publicHandle: account.publicHandle,
    authProvider: account.authProvider,
    signedInAt: new Date().toISOString(),
  };
  saveAuthSession(session);

  return { ok: true, session };
}

export interface OAuthSignInInput {
  provider: 'google' | 'apple';
  email: string;
  travelerName?: string;
  publicHandle?: string;
  homeCityId?: string;
  allowCreateIfMissing?: boolean;
}

export async function signInWithLocalOAuth(
  input: OAuthSignInInput
): Promise<AuthResult & { isNewAccount?: boolean }> {
  const emailErr =
    input.provider === 'google' ? validateGmailAddress(input.email) : validateEmail(input.email);
  if (emailErr) return { ok: false, error: emailErr, field: 'email' };

  const cleanEmail = input.email.trim().toLowerCase();
  const accounts = getStoredAccounts();
  const existing = accounts.find((acc) => acc.email.toLowerCase() === cleanEmail);

  if (!existing && !input.allowCreateIfMissing) {
    return {
      ok: false,
      error: `No NOMAD account found for ${cleanEmail}. Please sign up first.`,
      field: 'email',
    };
  }

  if (existing) {
    const session: AuthSession = {
      userId: existing.userId,
      email: existing.email,
      travelerName: existing.travelerName,
      publicHandle: existing.publicHandle,
      authProvider: input.provider,
      signedInAt: new Date().toISOString(),
    };
    saveAuthSession(session);
    return { ok: true, session, isNewAccount: false };
  }

  const defaultName =
    input.travelerName?.trim() ||
    cleanEmail
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase()) ||
    'Explorer';
  const travelerError = validateTravelerName(defaultName);
  if (travelerError) {
    return { ok: false, error: travelerError, field: 'travelerName' };
  }

  let candidateHandle = normalizePublicHandle(
    input.publicHandle?.trim() || suggestHandleFromName(defaultName)
  );
  if (!isHandleAvailable(candidateHandle)) {
    candidateHandle = `${candidateHandle.slice(0, 18)}.${Math.floor(100 + Math.random() * 900)}`;
  }

  const randomSecret = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const salt = generateSalt();
  const passwordHash = await hashPassword(randomSecret, salt);
  const userId = `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const now = new Date().toISOString();

  const newAccount: StoredAuthAccount = {
    userId,
    email: cleanEmail,
    travelerName: defaultName,
    publicHandle: candidateHandle,
    passwordHash,
    salt,
    authProvider: input.provider,
    homeCityId: input.homeCityId,
    createdAt: now,
  };

  saveStoredAccounts([newAccount, ...accounts]);

  const session: AuthSession = {
    userId,
    email: cleanEmail,
    travelerName: defaultName,
    publicHandle: candidateHandle,
    authProvider: input.provider,
    signedInAt: now,
  };
  saveAuthSession(session);

  return { ok: true, session, isNewAccount: true };
}

export function updateLocalAccountIdentity(
  userId: string,
  patch: { travelerName?: string; publicHandle?: string }
): { ok: boolean; error?: string } {
  const accounts = getStoredAccounts();
  const idx = accounts.findIndex((acc) => acc.userId === userId);

  const nextHandle = patch.publicHandle ? normalizePublicHandle(patch.publicHandle) : undefined;
  if (nextHandle) {
    const handleErr = validatePublicHandle(nextHandle);
    if (handleErr) return { ok: false, error: handleErr };
    const conflict = accounts.some(
      (acc) => acc.publicHandle.toLowerCase() === nextHandle && acc.userId !== userId
    );
    if (conflict) {
      return { ok: false, error: `Username "@${nextHandle}" is already taken.` };
    }
  }

  if (idx >= 0) {
    const updated: StoredAuthAccount = {
      ...accounts[idx],
      travelerName: patch.travelerName?.trim() || accounts[idx].travelerName,
      publicHandle: nextHandle || accounts[idx].publicHandle,
    };
    const nextAccounts = [...accounts];
    nextAccounts[idx] = updated;
    saveStoredAccounts(nextAccounts);
  }

  const currentSession = getAuthSession();
  if (currentSession && currentSession.userId === userId) {
    saveAuthSession({
      ...currentSession,
      travelerName: patch.travelerName?.trim() || currentSession.travelerName,
      publicHandle: nextHandle || currentSession.publicHandle,
    });
  }

  return { ok: true };
}

export function removeLocalAccount(userId: string): void {
  const accounts = getStoredAccounts().filter((acc) => acc.userId !== userId);
  saveStoredAccounts(accounts);
  const currentSession = getAuthSession();
  if (currentSession?.userId === userId) {
    saveAuthSession(null);
  }
}
