/**
 * Passcode gate.
 *
 * A visitor who enters the right passcode gets a signed session cookie:
 *
 *   v1.<expiry-unix-seconds>.<base64url HMAC-SHA256 of "v1.<expiry>">
 *
 * The HMAC key is derived from ABHYASA_COOKIE_SECRET *and* ABHYASA_PASSCODE,
 * so changing either one invalidates every cookie already handed out.
 *
 * Only Web Crypto is used, so this module runs in the proxy and in route
 * handlers alike.
 */

export const SESSION_COOKIE = "abhyasa_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

const TOKEN_VERSION = "v1";
const encoder = new TextEncoder();

function passcode(): string | undefined {
  const value = process.env.ABHYASA_PASSCODE;
  return value && value.length > 0 ? value : undefined;
}

/** True when a passcode is configured. Without one, nobody gets in. */
export function isConfigured(): boolean {
  return passcode() !== undefined;
}

function base64url(bytes: ArrayBuffer): string {
  let binary = "";
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Compare two equal-length byte arrays without an early exit. */
function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function sha256(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

async function signingKey(): Promise<CryptoKey | undefined> {
  const code = passcode();
  if (!code) return undefined;
  const secret = process.env.ABHYASA_COOKIE_SECRET ?? "";
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(`abhyasa:${secret}:${code}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

async function sign(payload: string, key: CryptoKey): Promise<string> {
  return base64url(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
}

/**
 * Check a submitted passcode. Both sides are hashed first, so the comparison
 * takes the same time whatever the length of the guess.
 */
export async function checkPasscode(candidate: string): Promise<boolean> {
  const code = passcode();
  if (!code) return false;
  const [a, b] = await Promise.all([sha256(candidate), sha256(code)]);
  return timingSafeEqual(a, b);
}

export async function createSessionToken(now: number = Date.now()): Promise<string> {
  const key = await signingKey();
  if (!key) throw new Error("ABHYASA_PASSCODE is not set");
  const expiry = Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = `${TOKEN_VERSION}.${expiry}`;
  return `${payload}.${await sign(payload, key)}`;
}

export async function verifySessionToken(
  token: string | undefined,
  now: number = Date.now(),
): Promise<boolean> {
  if (!token) return false;
  const key = await signingKey();
  if (!key) return false;

  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_VERSION) return false;
  const expiry = Number(parts[1]);
  if (!Number.isInteger(expiry) || expiry * 1000 <= now) return false;

  const expected = await sign(`${parts[0]}.${parts[1]}`, key);
  return timingSafeEqual(encoder.encode(parts[2]), encoder.encode(expected));
}

/* ----------------------------------------------------------------------- */
/* Editing                                                                  */
/* ----------------------------------------------------------------------- */

/**
 * Saving notes from the site (see lib/editor.ts) can need a second passcode,
 * ABHYASA_EDITOR_PASSCODE, so that the reading passcode can be shared. Typing
 * it gives an "editor" cookie in the same format as the session cookie,
 * signed with a key that also includes the editor passcode. Without
 * ABHYASA_EDITOR_PASSCODE set, being signed in is enough to edit.
 */
export const EDITOR_COOKIE = "abhyasa_editor";
const EDITOR_TOKEN_VERSION = "e1";

function editorPasscode(): string | undefined {
  const value = process.env.ABHYASA_EDITOR_PASSCODE;
  return value && value.length > 0 ? value : undefined;
}

/** True when saving needs the editor passcode as well as the sign-in. */
export function editorPasscodeRequired(): boolean {
  return editorPasscode() !== undefined;
}

export async function checkEditorPasscode(candidate: string): Promise<boolean> {
  const code = editorPasscode();
  if (!code) return false;
  const [a, b] = await Promise.all([sha256(candidate), sha256(code)]);
  return timingSafeEqual(a, b);
}

async function editorKey(): Promise<CryptoKey | undefined> {
  const code = passcode();
  const editor = editorPasscode();
  if (!code || !editor) return undefined;
  const secret = process.env.ABHYASA_COOKIE_SECRET ?? "";
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(`abhyasa-editor:${secret}:${code}:${editor}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

export async function createEditorToken(now: number = Date.now()): Promise<string> {
  const key = await editorKey();
  if (!key) throw new Error("ABHYASA_EDITOR_PASSCODE is not set");
  const expiry = Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS;
  const payload = `${EDITOR_TOKEN_VERSION}.${expiry}`;
  return `${payload}.${await sign(payload, key)}`;
}

export async function verifyEditorToken(token: string | undefined, now: number = Date.now()): Promise<boolean> {
  if (!token) return false;
  const key = await editorKey();
  if (!key) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== EDITOR_TOKEN_VERSION) return false;
  const expiry = Number(parts[1]);
  if (!Number.isInteger(expiry) || expiry * 1000 <= now) return false;
  const expected = await sign(`${parts[0]}.${parts[1]}`, key);
  return timingSafeEqual(encoder.encode(parts[2]), encoder.encode(expected));
}

/**
 * Only allow redirects back to a path on this site, never to another origin
 * ("//evil.example" or "/\evil.example" would leave the site).
 */
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  if (value.startsWith("/login") || value.startsWith("/api/")) return "/";
  return value;
}
