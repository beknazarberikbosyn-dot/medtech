/**
 * Optional PIN for the real child's data on this device.
 * AES-GCM with a key derived from the PIN (PBKDF2). The PIN is not stored
 * anywhere: forgotten PIN = the data can only be deleted.
 *
 * It protects against someone who picks up the phone. A short PIN does not
 * protect against a specialist with a copy of the storage; the UI says so.
 */
export interface Sealed {
  v: 1;
  salt: string;
  iv: string;
  data: string;
}

export const MIN_PIN = 6;
const ROUNDS = 310_000;

const b64 = (u: Uint8Array) => {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
const un64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const canSeal = () => typeof crypto !== 'undefined' && Boolean(crypto.subtle);

export interface VaultKey {
  key: CryptoKey;
  salt: string;
}

export async function makeKey(pin: string, salt = b64(crypto.getRandomValues(new Uint8Array(16)))): Promise<VaultKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: un64(salt), iterations: ROUNDS },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { key, salt };
}

export async function seal(value: unknown, k: VaultKey): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, new TextEncoder().encode(JSON.stringify(value)));
  return { v: 1, salt: k.salt, iv: b64(iv), data: b64(new Uint8Array(data)) };
}

/** Throws when the PIN is wrong or the data was changed. */
export async function open<T>(s: Sealed, k: VaultKey): Promise<T> {
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(s.iv) }, k.key, un64(s.data));
  return JSON.parse(new TextDecoder().decode(data)) as T;
}

export const isSealed = (x: unknown): x is Sealed => Boolean(x && typeof x === 'object' && (x as Sealed).v === 1 && 'data' in (x as object));
