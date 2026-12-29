let visitTracked = false;

interface NavigatorWithExtras extends Navigator {
  deviceMemory?: number;
  connection?: {
    effectiveType?: string;
    downlink?: number;
    rtt?: number;
    saveData?: boolean;
  };
  userAgentData?: {
    mobile?: boolean;
    platform?: string;
    brands?: Array<{ brand: string; version: string }>;
    getHighEntropyValues?: (
      hints: string[],
    ) => Promise<{
      platform?: string;
      platformVersion?: string;
      model?: string;
      mobile?: boolean;
      brands?: Array<{ brand: string; version: string }>;
    }>;
  };
}

function getOrCreateId(storage: Storage | null, key: string): string | null {
  try {
    if (!storage) return null;
    const existing = storage.getItem(key);
    if (existing) return existing;
    const next =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    storage.setItem(key, next);
    return next;
  } catch {
    return null;
  }
}

async function readClientHints(nav: NavigatorWithExtras) {
  const uaData = nav.userAgentData;
  if (!uaData) return null;
  try {
    const high = uaData.getHighEntropyValues
      ? await uaData.getHighEntropyValues(['platform', 'platformVersion', 'model', 'mobile', 'brands'])
      : null;
    const rawBrands = high?.brands || uaData.brands || [];
    return {
      platform: high?.platform ?? uaData.platform ?? null,
      platformVersion: high?.platformVersion ?? null,
      model: high?.model ?? null,
      mobile: high?.mobile ?? uaData.mobile ?? null,
      brands: rawBrands.map((b) => `${b.brand} ${b.version}`),
    };
  } catch {
    return {
      platform: uaData.platform ?? null,
      platformVersion: null,
      model: null,
      mobile: uaData.mobile ?? null,
      brands: (uaData.brands || []).map((b) => `${b.brand} ${b.version}`),
    };
  }
}

/**
 * Fire-and-forget visit logger called once per page load.
 * Never prompts for permissions and silently ignores errors so animations are unaffected.
 */
export function trackVisit(): void {
  if (visitTracked) return;
  visitTracked = true;

  void (async () => {
    try {
      const nav = navigator as NavigatorWithExtras;
      const params = new URLSearchParams(window.location.search);
      const clientHints = await readClientHints(nav);
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
      const conn = nav.connection;
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const colorScheme = window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';

      const payload = {
        clientTimestamp: new Date().toISOString(),
        timezone: tz,
        timezoneOffsetMinutes: new Date().getTimezoneOffset(),
        visitorId: getOrCreateId(window.localStorage, 'wish:visitor-id'),
        sessionId: getOrCreateId(window.sessionStorage, 'wish:session-id'),
        pageUrl: window.location.href,
        pathname: window.location.pathname,
        query: window.location.search,
        referrer: document.referrer || null,
        utm: {
          source: params.get('utm_source'),
          medium: params.get('utm_medium'),
          campaign: params.get('utm_campaign'),
          term: params.get('utm_term'),
          content: params.get('utm_content'),
          id: params.get('utm_id'),
        },
        clickIds: {
          fbclid: params.get('fbclid'),
          gclid: params.get('gclid'),
          igsh: params.get('igsh'),
          ref: params.get('ref'),
        },
        userAgent: nav.userAgent,
        clientHints,
        screen: {
          width: window.screen.width,
          height: window.screen.height,
          availWidth: window.screen.availWidth,
          availHeight: window.screen.availHeight,
          pixelRatio: window.devicePixelRatio || 1,
          colorDepth: window.screen.colorDepth,
          orientation: window.screen.orientation?.type ?? null,
        },
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight,
        },
        hardware: {
          cpuCores: nav.hardwareConcurrency ?? null,
          deviceMemoryGB: nav.deviceMemory ?? null,
          maxTouchPoints: nav.maxTouchPoints ?? 0,
        },
        preferences: {
          language: nav.language || null,
          languages: Array.from(nav.languages || []),
          cookieEnabled: nav.cookieEnabled,
          doNotTrack: nav.doNotTrack ?? null,
          online: nav.onLine,
          prefersReducedMotion,
          colorScheme,
        },
        connection: conn
          ? {
              effectiveType: conn.effectiveType ?? null,
              downlink: conn.downlink ?? null,
              rtt: conn.rtt ?? null,
              saveData: conn.saveData ?? null,
            }
          : null,
      };

      const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
      await fetch(`${baseUrl}/api/visits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      });
    } catch {
      // Never break or delay the greeting experience if the backend is offline
    }
  })();
}
