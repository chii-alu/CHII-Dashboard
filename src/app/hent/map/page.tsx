"use client";
// HENT map on its own page: ventures, venture funding and jobs by the founders' nationality (not where the ventures operate), made for phones (HENT At a Glance links here from its map preview).
import PortalNav from "@/components/layout/portal-nav";
import { PhoneMap } from "@/components/maps/phone-map";
import { hentMapLayers } from "@/lib/hent-map-layers";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function HentMapPage() {
  const { data: rows } = useDashboardData(
    () => fetch("/api/hent-map").then(r => r.json()).then(r => (Array.isArray(r?.countries) ? r.countries : [])),
    []
  );
  // HENT At a Glance totals: participants without a country are counted there but not mapped.
  const { data: head } = useDashboardData(
    () => fetch("/api/hent-section/At%20a%20Glance").then(r => r.json()).then(r => r.headlines || []),
    []
  );
  const value = (m: string) => head?.find((h: any) => h.metric === m)?.value ?? null;
  return (
    <>
      <PortalNav portal="hent" />
      <div className="chii-map-page">
        {rows
          ? <PhoneMap layers={hentMapLayers({ countries: rows })} backHref="/hent/at-a-glance" color="#2D6A4F" unit="ventures" basis="by founder nationality"
              headlines={{ ventures: { total: value("Ventures Supported"), countries: rows.filter((c: any) => (c.ventures ?? 0) > 0).length } }} />
          : <div style={{ height: "100%", display: "grid", placeItems: "center", backgroundColor: "#1f2937", color: "rgba(255,255,255,0.7)", fontSize: 13 }}>Loading map…</div>}
      </div>
    </>
  );
}
