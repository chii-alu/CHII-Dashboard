// HECO map rows (one per country with people reached) from /api/dashboard-map?dashboard=HECO.
export type MapCountry = { country: string; missionStudents: number | null; interventions: Record<string, number> };

export const hecoMapRows = (countries: MapCountry[] | undefined) =>
  (countries ?? [])
    .map(c => ({ country: c.country, value: c.missionStudents ?? Object.values(c.interventions).reduce((a, b) => a + b, 0) }))
    .filter(r => r.value > 0);
