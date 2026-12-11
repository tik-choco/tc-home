export type Site = {
  id: string;
  url: string;
  title: string;
  hostname: string;
  addedAt: number;
};

export function safeHostname(input: string) {
  try {
    return new URL(input).hostname;
  } catch {
    return input.replace(/^https?:\/\//i, '').split('/')[0] || input;
  }
}

export function normalizeUrl(input: string) {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function validateWebsiteAddress(input: string) {
  const trimmed = input.trim();
  if (!trimmed) return { error: 'empty' } as const;

  if (/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { error: 'invalid' } as const;
  }

  const url = normalizeUrl(trimmed);
  if (/\s|\\/.test(trimmed) || !/^https?:\/\/[^/?#]/i.test(url)) {
    return { error: 'invalid' } as const;
  }

  try {
    return { url: new URL(url) } as const;
  } catch {
    return { error: 'invalid' } as const;
  }
}

// Key for "is this app already added?" comparisons. Two URLs share a key only
// when they open the same app: the scheme and trailing slashes are ignored and
// the host is compared case-insensitively (URL already lowercases it), but the
// port, the case of the path and query, and the fragment are kept, because
// they can select a different app or a hash route on the same host.
// This key is strictly finer than the older fully lowercased one: URLs that
// were distinct before stay distinct, so data saved by older versions never
// gains duplicates and nothing kept before is dropped now.
export function normalizeUrlKey(url: string) {
  try {
    const parsed = new URL(url.trim());
    const path = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.host}${path}${parsed.search}${parsed.hash}`;
  } catch {
    return url.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  }
}

export function makeTitle(hostname: string) {
  return hostname.replace(/^www\./i, '').split('.')[0] || 'Site';
}

export async function fetchPageTitle(url: string, signal?: AbortSignal) {
  try {
    const res = await fetch(url, { method: 'GET', signal });
    if (!res.ok) return null;
    const text = await res.text();
    const match = text.match(/<title[^>]*>([^<]*)<\/title>/i);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}
