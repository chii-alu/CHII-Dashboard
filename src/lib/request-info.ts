// Who is on the other end of a request: location (Vercel's headers, worked out from the IP), IP address
// and browser. Runs on the server and in the middleware (no Node-only APIs here).

export interface Geo { city: string | null; region: string | null; country: string | null }

export function geoFrom(headers: Headers): Geo {
  const read = (name: string) => {
    const v = headers.get(name);
    if (!v) return null;
    try { return decodeURIComponent(v); } catch { return v; }
  };
  return { city: read("x-vercel-ip-city"), region: read("x-vercel-ip-country-region"), country: read("x-vercel-ip-country") };
}

/** The visitor's IP: the first address in x-forwarded-for (set by Vercel). Null locally. */
export function clientIp(headers: Headers): string | null {
  const fwd = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || headers.get("x-real-ip") || null;
}

export function userAgent(headers: Headers): string | null {
  return headers.get("user-agent")?.slice(0, 400) || null;
}

/** "Chrome · macOS". Null when the browser or system can't be told (e.g. a server-side request). */
export function deviceOf(ua: string | null): string | null {
  if (!ua) return null;
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : null;
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : null;
  return browser && os ? `${browser} · ${os}` : null;
}

/** The site's address for links in emails. */
export function originOf(headers: Headers): string {
  const host = headers.get("x-forwarded-host") || headers.get("host") || "localhost:3000";
  const proto = headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
