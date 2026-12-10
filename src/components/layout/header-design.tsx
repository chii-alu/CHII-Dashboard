/* Decorative header background — faint triangle pattern with the two brand
   design elements bleeding off the left & right edges and a solid-navy centre
   so the header title stays readable. Drop this as the first child of a
   position:relative, overflow:hidden header with backgroundColor #102C5E. */
/** tone "green" is the HENT header; the default is the navy used everywhere else. */
export default function HeaderDesign({ tone = "navy" }: { tone?: "navy" | "green" } = {}) {
  const [rgb, hex] = tone === "green" ? ["45,106,79", "#2D6A4F"] : ["16,44,94", "#102C5E"];
  return (
    <>
      {/* Design elements anchored to the left & right edges (natural aspect ratio) */}
      <img className="chii-header-art chii-header-art-left" src="/images/design1.png" alt="" aria-hidden="true"
        style={{ position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", height: "100%", width: "auto", maxWidth: "none", zIndex: 1, pointerEvents: "none", userSelect: "none" }} />
      <img className="chii-header-art chii-header-art-right" src="/images/design2.png" alt="" aria-hidden="true"
        style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%) scaleX(-1)", height: "100%", width: "auto", maxWidth: "none", zIndex: 1, pointerEvents: "none", userSelect: "none" }} />

      {/* Center-blue overlay — keeps the title area solid navy & readable */}
      <div className="chii-header-fade" style={{ position: "absolute", inset: 0, zIndex: 2, pointerEvents: "none", background: `linear-gradient(90deg, rgba(${rgb},0) 0%, ${hex} 34%, ${hex} 66%, rgba(${rgb},0) 100%)` }} />

      {/* Faint triangle pattern across the whole header */}
      <div className="chii-header-pattern" style={{ position: "absolute", inset: 0, zIndex: 3, pointerEvents: "none", backgroundImage: "url('/images/Pat.png')", backgroundSize: "auto 100%", backgroundRepeat: "repeat", backgroundPosition: "center", opacity: 0.05 }} />
    </>
  );
}
