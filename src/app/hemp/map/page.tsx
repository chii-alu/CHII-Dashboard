"use client";
// HEMP reach map on its own page, made for phones (HEMP At a Glance links here from its map preview).
import PortalNav from "@/components/layout/portal-nav";
import { PhoneMap } from "@/components/maps/phone-map";
import { useDashboardData } from "@/hooks/useDashboardData";
import { hempMapLayers } from "@/lib/hemp-map-layers";

export default function HempMapPage() {
  const { data } = useDashboardData(() => fetch("/api/hemp-map").then(r => r.json()), []);
  // HEMP At a Glance totals: students without a country are counted there but not mapped.
  const { data: head } = useDashboardData(() => fetch("/api/hemp-section/At%20a%20Glance").then(r => r.json()).then(r => r.headlines || []), []);
  const value = (m: string) => head?.find((h: any) => h.metric === m)?.value ?? null;
  return (
    <>
      <PortalNav portal="hemp" />
      <div className="chii-map-page">
        {data
          ? <PhoneMap layers={hempMapLayers(data)} backHref="/hemp"
            headlines={{ students: { total: value("Total Students Reached"), countries: value("Countries Reached") } }} />
          : <div style={{ height: "100%", display: "grid", placeItems: "center", backgroundColor: "#1f2937", color: "rgba(255,255,255,0.7)", fontSize: 13 }}>Loading map…</div>}
      </div>
    </>
  );
}
