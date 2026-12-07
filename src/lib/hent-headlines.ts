"use client";
// Headline numbers for a HENT page's stat cards.
// The values live in different Supabase sections: Overview, Intervention (tagged by programme in
// `intervention`) and At a Glance. A page names its own section (and programme); lookups try that
// first, then At a Glance. Names match regardless of capitals ("PWD-led" = "Pwd-Led") and an extra
// "Total of " prefix, because the metric names in the sheet are not written the same way as the cards.
import { useDashboardData } from "@/hooks/useDashboardData";

type Row = { metric: string; value: number | null; intervention?: string | null };

const norm = (s: string) => s.toLowerCase().replace(/^total of /, "").replace(/[^a-z0-9%]+/g, " ").trim();

export function useHentHeadline(scope: { section: string; intervention?: string }) {
  const { data } = useDashboardData<Row[]>(
    () => {
      const get = (section: string) =>
        fetch(`/api/hent-section/${encodeURIComponent(section)}`).then(r => r.json()).then(r => (r.headlines || []) as Row[]).catch(() => []);
      return Promise.all([
        scope.section === "At a Glance" ? Promise.resolve([] as Row[]) : get(scope.section),
        get("At a Glance"),
      ]).then(([own, glance]) => [
        ...own.filter(r => !scope.intervention || norm(r.intervention ?? "") === norm(scope.intervention)),
        ...glance,
      ]);
    },
    [scope.section, scope.intervention]
  );
  return (metric: string): number | null => {
    const want = norm(metric);
    return data?.find(r => norm(r.metric) === want && r.value != null)?.value ?? null;
  };
}
