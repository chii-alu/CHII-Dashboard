"use client";
// HENT reach map on its own page, made for phones (HENT At a Glance links here from its map preview).
import PortalNav from "@/components/layout/portal-nav";
import { PhoneMap } from "@/components/maps/phone-map";
import { useDashboardData } from "@/hooks/useDashboardData";

export default function HentMapPage() {
  const { data: rows } = useDashboardData(
    () => fetch("/api/hent-map").then(r => r.json()).then(r => (Array.isArray(r) ? r : [])),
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
          ? <PhoneMap layers={[{ key: "participants", label: "Participants", rows }]} backHref="/hent/at-a-glance" color="#2D6A4F"
              headlines={{ participants: { total: value("Total Participants"), countries: value("Countries Reached") } }} />
          : <div style={{ height: "100%", display: "grid", placeItems: "center", backgroundColor: "#1f2937", color: "rgba(255,255,255,0.7)", fontSize: 13 }}>Loading map…</div>}
      </div>
    </>
  );
}
