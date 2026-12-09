/**
 * Universal Server Base URL:
 * Resolves the backend base URL from VITE_API_URL in production (Cloudflare Pages),
 * or falls back to localhost during local development.
 */
export const SERVER_BASE = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
  : (typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? 'http://localhost:5000'
      : (typeof window !== 'undefined' ? window.location.origin : ''));

/**
 * Normalizes image URLs so that relative paths (/uploads/products/...)
 * resolve cleanly against the production backend domain.
 */
export function getImageUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${SERVER_BASE}${cleanPath}`;
}
