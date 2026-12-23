type TokenListener = (token: string | null) => void;

// Access tokens are intentionally kept in memory only (never localStorage)
// to minimize XSS token theft. Session persistence across reloads relies on
// the server's HttpOnly rotated refresh cookie via POST /api/v1/auth/refresh.
let inMemoryAccessToken: string | null = null;
const listeners = new Set<TokenListener>();

export const getAccessToken = (): string | null => inMemoryAccessToken;

export const setClientSessionFlag = (): void => {
  if (typeof document !== 'undefined') {
    const secureAttr = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `lensora_logged_in=1; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax${secureAttr}`;
  }
};

export const clearClientSessionFlag = (): void => {
  if (typeof document !== 'undefined') {
    document.cookie = 'lensora_logged_in=; path=/; max-age=0; SameSite=Lax';
  }
};

export const setAccessToken = (token: string | null): void => {
  inMemoryAccessToken = token;
  if (token) {
    setClientSessionFlag();
  }
  listeners.forEach((listener) => listener(inMemoryAccessToken));
};

export const clearAccessToken = (): void => {
  setAccessToken(null);
};

export const subscribeAccessToken = (listener: TokenListener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
