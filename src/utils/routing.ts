import type { AppRoute, PublicUrlValidation } from '../types/survey';

export function parseHashRoute(hash: string, search = ''): AppRoute {
  // Support legacy query link if opened by accident
  if (search) {
    const params = new URLSearchParams(search);
    if (params.get('view') === 'survey') {
      const r = params.get('round');
      if (r === '1') return { view: 'khao-sat', round: 1 };
      if (r === '2') return { view: 'khao-sat', round: 2 };
      return { view: 'khao-sat' };
    }
  }

  const raw = (hash || '#/').replace(/^#/, '');
  const [pathPart, queryPart] = raw.split('?');
  const normalized = pathPart.replace(/\/+$/, '') || '/';
  const queryParams = new URLSearchParams(queryPart ?? '');

  if (normalized === '/chieu') {
    return { view: 'chieu' };
  }
  if (normalized === '/xem') {
    return { view: 'xem' };
  }
  const xemMatch = normalized.match(/^\/xem\/(\d+)$/);
  if (xemMatch) {
    const num = parseInt(xemMatch[1], 10);
    const clamped = Math.max(1, Math.min(12, Number.isFinite(num) ? num : 1));
    return { view: 'xem', initialSlide: clamped };
  }
  if (normalized === '/dieu-hanh/sua') {
    return { view: 'dieu-hanh-sua' };
  }
  if (normalized === '/dieu-hanh') {
    return {
      view: 'dieu-hanh',
      autoRehearsal: queryParams.get('rehearsal') === '1'
    };
  }
  if (normalized === '/khao-sat') {
    return { view: 'khao-sat' };
  }
  if (normalized === '/khao-sat/1') {
    return { view: 'khao-sat', round: 1 };
  }
  if (normalized === '/khao-sat/2') {
    return { view: 'khao-sat', round: 2 };
  }
  return { view: 'picker' };
}

export function normalizePublicBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  // Strip any existing hash fragment and trailing slashes
  const withoutHash = trimmed.split('#')[0];
  return withoutHash.replace(/\/+$/, '');
}

export function validatePublicUrl(rawUrl: string, isInIframe = false): PublicUrlValidation {
  const normalizedUrl = normalizePublicBaseUrl(rawUrl);
  if (!normalizedUrl) {
    return {
      isEmpty: true,
      isValidHttps: false,
      warnings: [],
      normalizedUrl: ''
    };
  }

  const warnings: string[] = [];
  const isValidHttps = normalizedUrl.toLowerCase().startsWith('https://');

  if (!isValidHttps) {
    warnings.push('Địa chỉ công khai phải bắt đầu bằng https:// để điện thoại mở ổn định.');
  }

  const lower = normalizedUrl.toLowerCase();
  const hasLocalHost = lower.includes('localhost') || lower.includes('127.0.0.1');
  const hasRawIp = /^https?:\/\/(\d{1,3}\.){3}\d{1,3}(:\d+)?(\/|$)/i.test(normalizedUrl);
  const hasAiStudioDevPreview = lower.includes('ais-dev-');

  if (hasLocalHost || hasRawIp || hasAiStudioDevPreview || isInIframe) {
    warnings.push(
      'Link xem thử trong AI Studio có thể chỉ chủ tài khoản mở được. Hãy dùng link sau khi Deploy.'
    );
  }

  return {
    isEmpty: false,
    isValidHttps,
    warnings,
    normalizedUrl
  };
}

export function buildHashSurveyUrl(publicUrl: string, round?: 1 | 2): string {
  const normalized = normalizePublicBaseUrl(publicUrl);
  if (!normalized) return '';
  return round ? `${normalized}/#/khao-sat/${round}` : `${normalized}/#/khao-sat`;
}

export function buildHashShareViewUrl(publicUrl: string): string {
  const normalized = normalizePublicBaseUrl(publicUrl);
  if (!normalized) return '';
  return `${normalized}/#/xem`;
}

const VIEWER_LOCK_STORAGE_KEY = 'nv12_viewer_session_locked_v1';

export function isViewerSessionLocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(VIEWER_LOCK_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function lockViewerSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(VIEWER_LOCK_STORAGE_KEY, '1');
  } catch {
    // ignore storage errors in restricted browsers
  }
}

export function isReadOnlyShareHash(hash?: string): boolean {
  const target =
    typeof hash === 'string'
      ? hash
      : typeof window !== 'undefined'
        ? window.location.hash
        : '';
  if (parseHashRoute(target).view === 'xem') {
    return true;
  }
  return typeof hash !== 'string' && isViewerSessionLocked();
}

export function formatShortDisplayUrl(fullUrl: string): string {
  return fullUrl.replace(/^https?:\/\//i, '');
}
