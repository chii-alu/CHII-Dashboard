"use client";
// Executive reach map on its own page, made for phones (At a Glance links here from its map preview).
import { PhoneMap, type MapLayer } from "@/components/maps/phone-map";
import { useDashboardData } from "@/hooks/useDashboardData";

const rowsOf = (breakdown: string) => () =>
  fetch(`/api/exec-map?breakdown=${encodeURIComponent(breakdown)}`).then(r => r.json()).then(rows => (Array.isArray(rows) ? rows : []));

export default function ExecutiveMapPage() {
  const { data: outreach } = useDashboardData(rowsOf("Outreach"), []);
  const { data: youth } = useDashboardData(rowsOf("Youth in Work"), []);
  const { data: entrepreneurs } = useDashboardData(rowsOf("Entrepreneurs"), []);
  const layers: MapLayer[] = [
    { key: "outreach", label: "Outreach", rows: outreach ?? [] },
    { key: "youth", label: "Youth in Work", rows: youth ?? [] },
    { key: "entrepreneurs", label: "Entrepreneurs", rows: entrepreneurs ?? [] },
  ].filter(l => l.rows.length > 0);

  return (
    <div className="chii-map-page">
      {outreach && youth && entrepreneurs
        ? <PhoneMap layers={layers} backHref="/executive/at-a-glance" />
        : <div style={{ height: "100%", display: "grid", placeItems: "center", backgroundColor: "#1f2937", color: "rgba(255,255,255,0.7)", fontSize: 13 }}>Loading map…</div>}
    </div>
  );
}
