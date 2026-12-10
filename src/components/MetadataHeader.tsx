import React from 'react';
import HeaderDesign from "@/components/layout/header-design";

interface MetadataHeaderProps {
  title: string;
  subtitle: string;
  dataSource?: string;
  lastUpdated?: string;
  participantsCount?: number | null;
  /** Unique individuals reached (excluding events), shown after the participants count. */
  uniqueCount?: number | null;
  period?: string;
  customContent?: React.ReactNode;
  /** "green" for HENT pages, which use the HENT green header. */
  tone?: "navy" | "green";
}

export function MetadataHeader({
  title,
  subtitle,
  dataSource = "CHII MELA Consolidated Database",
  lastUpdated = "",
  participantsCount,
  uniqueCount,
  period = "2025–2030",
  customContent,
  tone = "navy",
}: MetadataHeaderProps) {
  const green = tone === "green";
  const sub = green ? "rgba(190,228,214,0.78)" : "#85B7EB";
  const meta = green ? "rgba(190,228,214,0.5)" : "rgba(181,212,244,0.5)";
  const label = green ? "rgba(190,228,214,0.8)" : "rgba(181,212,244,0.8)";
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-2">
      <header style={{ position: "relative", overflow: "hidden", backgroundColor: green ? "#2D6A4F" : "var(--brand-primary)", borderRadius: 12, minHeight: 120, display: "flex", alignItems: "center" }}>
        <HeaderDesign tone={tone} />
        <div className="chii-header-text px-5 sm:px-6 py-3.5 sm:py-6" style={{ position: "relative", zIndex: 10, width: "100%" }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
              <h1 className="text-lg font-black leading-tight" style={{ color: "white", letterSpacing: "0.01em" }}>{title}</h1>
            </div>
            <p className="chii-header-sub text-[12px] sm:text-sm mt-1 sm:mt-2 font-medium" style={{ color: sub }}>{subtitle}</p>
            <div className="chii-meta-row mt-1.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[12px] sm:text-[13px]" style={{ color: meta }}>
              <span className="chii-meta-optional"><span style={{ color: label, fontWeight: 600 }}>Data source:</span> {dataSource}</span>
              <span aria-hidden="true" className="chii-meta-sep">·</span>
              <span><span style={{ color: label, fontWeight: 600 }}>Period:</span> {period}</span>
              {participantsCount !== undefined && (
                <>
                  <span aria-hidden="true" className="chii-meta-sep">·</span>
                  <span className="chii-meta-optional">{participantsCount === null ? "In coming data" : `${participantsCount} participants tracked`}</span>
                </>
              )}
              {uniqueCount != null && (
                <>
                  <span aria-hidden="true" className="chii-meta-sep">·</span>
                  <span className="chii-meta-optional">{`${uniqueCount.toLocaleString("en-US")} unique individuals (excl. events)`}</span>
                </>
              )}
              <span aria-hidden="true" className="chii-meta-sep">·</span>
              <span><span style={{ color: label, fontWeight: 600 }}>Last updated:</span> {lastUpdated}</span>
              {customContent}
            </div>
          </div>
        </div>
      </header>
    </div>
  );
}
