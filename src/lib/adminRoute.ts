export interface AdminRouteLocationLike {
  pathname: string;
  search?: string;
  hash: string;
}

const ADMIN_SEGMENT_SET = new Set(['admin', 'quan-tri']);
const TRUE_QUERY_VALUES = new Set(['', '1', 'true', 'yes', 'open']);

function normalizeHashSegments(rawHash: string): string[] {
  const cleaned = (rawHash || '')
    .trim()
    .replace(/^#/, '')
    .split('?')[0]
    .toLowerCase();
  return cleaned.split('/').filter(Boolean);
}

function normalizePathSegments(rawPathname: string): string[] {
  return (rawPathname || '/')
    .trim()
    .toLowerCase()
    .split('/')
    .filter(Boolean);
}

function isTruthyAdminQuery(params: URLSearchParams): boolean {
  for (const key of ['admin', 'quan-tri']) {
    if (params.has(key)) {
      const value = (params.get(key) ?? '').trim().toLowerCase();
      if (TRUE_QUERY_VALUES.has(value)) {
        return true;
      }
    }
  }

  const portalVal = (params.get('portal') ?? '').trim().toLowerCase();
  if (ADMIN_SEGMENT_SET.has(portalVal)) {
    return true;
  }

  return false;
}

/**
 * Determines whether the browser location explicitly targets the private owner
 * admin route via pathname (/admin, /quan-tri, or subpath ending in /admin),
 * hash (#admin, #/admin, #quan-tri, #/quan-tri), or query string (?admin=1,
 * ?portal=admin, ?quan-tri=1). Public landing page visits never match.
 */
export function isPrivateAdminLocation(loc: AdminRouteLocationLike): boolean {
  const pathSegments = normalizePathSegments(loc.pathname);
  if (pathSegments.some((segment) => ADMIN_SEGMENT_SET.has(segment))) {
    return true;
  }

  const hashSegments = normalizeHashSegments(loc.hash);
  if (hashSegments.length > 0 && ADMIN_SEGMENT_SET.has(hashSegments[0])) {
    return true;
  }

  const rawSearch = (loc.search || '').trim();
  if (rawSearch) {
    const params = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch);
    if (isTruthyAdminQuery(params)) {
      return true;
    }
  }

  return false;
}

/**
 * Returns a clean public URL with private admin path segments, hashes, and
 * admin query flags removed while preserving unrelated public parameters.
 */
export function buildCleanPublicUrl(loc: AdminRouteLocationLike): string {
  const rawSegments = (loc.pathname || '/').split('/').filter(Boolean);
  const firstAdminIdx = rawSegments.findIndex((segment) =>
    ADMIN_SEGMENT_SET.has(segment.toLowerCase()),
  );
  const cleanSegments = firstAdminIdx >= 0 ? rawSegments.slice(0, firstAdminIdx) : rawSegments;
  const cleanPath = cleanSegments.length > 0 ? `/${cleanSegments.join('/')}` : '/';

  const rawSearch = (loc.search || '').trim();
  const params = new URLSearchParams(rawSearch.startsWith('?') ? rawSearch.slice(1) : rawSearch);
  params.delete('admin');
  params.delete('quan-tri');
  const portalVal = (params.get('portal') ?? '').trim().toLowerCase();
  if (ADMIN_SEGMENT_SET.has(portalVal)) {
    params.delete('portal');
  }
  const cleanQuery = params.toString();

  const hashSegments = normalizeHashSegments(loc.hash);
  const cleanHash =
    hashSegments.length > 0 && ADMIN_SEGMENT_SET.has(hashSegments[0]) ? '' : (loc.hash || '').trim();

  return `${cleanPath}${cleanQuery ? `?${cleanQuery}` : ''}${cleanHash}`;
}
