"use client";
// HEMP reach map on its own page, made for phones (HEMP At a Glance links here from its map preview).
import PortalNav from "@/components/layout/portal-nav";
import { PhoneMap } from "@/components/maps/phone-map";
import { useDashboardData } from "@/hooks/useDashboardData";
import { hempMapLayers } from "@/lib/hemp-map-layers";

export default function HempMapPage() {
  const { data } = useDashboardData(() => fetch("/api/hemp-map").then(r => r.json()), []);
  return (
    <>
      <PortalNav portal="hemp" />
      <div className="chii-map-page">
        {data
          ? <PhoneMap layers={hempMapLayers(data)} backHref="/hemp" />
          : <div style={{ height: "100%", display: "grid", placeItems: "center", backgroundColor: "#1f2937", color: "rgba(255,255,255,0.7)", fontSize: 13 }}>Loading map…</div>}
      </div>
    </>
  );
}
