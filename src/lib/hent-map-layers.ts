// Map layers for HENT from /api/hent-map (phones): ventures, venture funding and jobs created by country.
import type { MapLayer } from "@/components/maps/phone-map";

type HentMapCountry = { country: string; ventures: number | null; funding: number | null; jobs: number | null };

export function hentMapLayers(data: { countries?: HentMapCountry[] } | null | undefined): MapLayer[] {
  const countries = data?.countries ?? [];
  const layer = (key: string, label: string, get: (c: HentMapCountry) => number | null): MapLayer => ({
    key, label, rows: countries.filter(c => get(c) != null).map(c => ({ country: c.country, value: get(c)! })),
  });
  return [
    layer("ventures", "Ventures", c => c.ventures),
    layer("funding", "Venture funding", c => c.funding),
    layer("jobs", "Jobs created", c => c.jobs),
  ].filter(l => l.rows.some(r => r.value > 0));
}
