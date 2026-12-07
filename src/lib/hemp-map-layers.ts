// Map layers for HEMP from /api/hemp-map: mission students, then each programme that has participants.
import type { MapLayer } from "@/components/maps/phone-map";

type HempMapCountry = { country: string; missionStudents: number | null; interventions: Record<string, number> };

export function hempMapLayers(data: { countries?: HempMapCountry[] } | null | undefined): MapLayer[] {
  const countries = data?.countries ?? [];
  const programmes = Array.from(new Set(countries.flatMap(c => Object.keys(c.interventions ?? {}))));
  const layers: MapLayer[] = [
    { key: "students", label: "Mission students", rows: countries.filter(c => c.missionStudents != null).map(c => ({ country: c.country, value: c.missionStudents! })) },
    ...programmes.map(p => ({ key: p, label: p, rows: countries.filter(c => c.interventions?.[p] != null).map(c => ({ country: c.country, value: c.interventions[p] })) })),
  ];
  return layers.filter(l => l.rows.some(r => r.value > 0));
}
