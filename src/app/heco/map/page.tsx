"use client";
// HECO reach map on its own page, made for phones (HECO At a Glance links here from its map preview).
import PortalNav from "@/components/layout/portal-nav";
import { PhoneMap } from "@/components/maps/phone-map";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useHecoHeadlines } from "@/components/heco/heco-shared";
import { hecoMapRows } from "@/app/heco/page";

export default function HecoMapPage() {
  const { data } = useDashboardData<{ countries: any[] }>(
    () => fetch("/api/dashboard-map?dashboard=HECO").then(r => r.json()),
    []
  );
  const headline = useHecoHeadlines();
  return (
    <>
      <PortalNav portal="heco" />
      <div className="chii-map-page">
        {data
          ? <PhoneMap layers={[{ key: "reach", label: "Beneficiaries", rows: hecoMapRows(data.countries) }]} backHref="/heco"
              headlines={{ reach: { total: headline("Total Beneficiaries Reached"), countries: headline("Countries Reached") } }} />
          : <div style={{ height: "100%", display: "grid", placeItems: "center", backgroundColor: "#1f2937", color: "rgba(255,255,255,0.7)", fontSize: 13 }}>Loading map…</div>}
      </div>
    </>
  );
}
