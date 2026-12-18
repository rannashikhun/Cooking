// Desktop app version of src/utils/appBase.ts: every site file and link points
// at the live site instead of this computer.
export const LIVE_SITE_ORIGIN = 'https://rannashikhun.github.io';
export const LIVE_SITE_BASE = '/Cooking';

export function getAppBasePrefix(): string {
  return LIVE_SITE_BASE;
}

export function getSiteOrigin(): string {
  return LIVE_SITE_ORIGIN;
}

export function stripAppBase(pathname: string): string {
  if (pathname === LIVE_SITE_BASE || pathname.startsWith(`${LIVE_SITE_BASE}/`)) {
    return pathname.slice(LIVE_SITE_BASE.length) || '/';
  }
  return pathname || '/';
}

export function withAppBase(routePath: string): string {
  const normalized = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return normalized === '/' ? `${LIVE_SITE_BASE}/` : `${LIVE_SITE_BASE}${normalized}`;
}

export function resolvePublicAsset(relativePath: string): string {
  const clean = relativePath.replace(/^\/+/, '');
  return `${LIVE_SITE_ORIGIN}${LIVE_SITE_BASE}/${clean}`;
}
