import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { formatEURShort, getSeatDetails } from "../utils/formatters";
import { EDITORIAL_EASE } from "./MotionPrimitives";

function inferVenueKind(event) {
  if (event?.venueType && ["theater", "festival", "stadium"].includes(event.venueType)) {
    return event.venueType;
  }
  const txt = `${event?.name || ""} ${event?.venue || ""}`.toLowerCase();
  if (
    txt.includes("estadio") ||
    txt.includes("riazor") ||
    txt.includes("balaídos") ||
    txt.includes("balaidos") ||
    txt.includes("partido") ||
    txt.includes("celta") ||
    txt.includes("arena")
  ) {
    return "stadium";
  }
  if (
    txt.includes("monte do gozo") ||
    txt.includes("camiño") ||
    txt.includes("festival") ||
    txt.includes("plaza") ||
    txt.includes("explanada")
  ) {
    return "festival";
  }
  return "theater";
}

export default function SeatMapPicker({
  event = null,
  eventTiers = [],
  tier,
  tickets = [],
  selectedSeat = 0,
  onSelectSeat,
  onSelectTier,
}) {
  const venueKind = inferVenueKind(event);
  const [viewMode, setViewMode] = useState("zones"); // "zones" | "seats"
  const [hoveredZoneId, setHoveredZoneId] = useState(null);
  const [hoveredStandKey, setHoveredStandKey] = useState(null);
  const [activeStandKey, setActiveStandKey] = useState("top");
  const [sectorPage, setSectorPage] = useState(0);
  const [hoveredSeat, setHoveredSeat] = useState(null);

  useEffect(() => {
    setSectorPage(0);
    setHoveredSeat(null);
  }, [tier?.id]);

  // Reset to zone map when switching to a different event
  const eventKey = eventTiers[0]?.eventId || tier?.eventId || "";
  useEffect(() => {
    setViewMode("zones");
  }, [eventKey]);

  const occupiedSet = useMemo(() => {
    const set = new Set(Array.isArray(tier?.takenSeats) ? tier.takenSeats.map(Number) : []);
    if (tier?.id) {
      tickets.forEach((t) => {
        if (String(t.tierId) === String(tier.id) && !t.refunded && Number(t.seatNumber) > 0) {
          set.add(Number(t.seatNumber));
        }
      });
    }
    return set;
  }, [tier, tickets]);

  if (!tier) return null;

  const primaryTier = eventTiers[0] || tier;
  const secondaryTier = eventTiers[1] || null;
  const extraTiers = venueKind === "stadium" ? eventTiers.slice(7) : eventTiers.slice(2);

  function handleEnterZone(targetTier, standKey = null) {
    if (!targetTier) return;
    if (standKey) setActiveStandKey(standKey);
    if (onSelectTier && targetTier.id !== tier.id) {
      onSelectTier(targetTier.id);
    }
    setViewMode("seats");
  }

  const totalSupply = Math.max(1, Number(tier.totalSupply || 40));
  const seatsPerSector = 50;
  const totalSectors = Math.ceil(totalSupply / seatsPerSector);
  const startSeat = sectorPage * seatsPerSector + 1;
  const endSeat = Math.min(totalSupply, startSeat + seatsPerSector - 1);

  const rows = [];
  for (let s = startSeat; s <= endSeat; s += 10) {
    const rowSeats = [];
    for (let offset = 0; offset < 10 && s + offset <= endSeat; offset++) {
      const seatNum = s + offset;
      rowSeats.push({
        num: seatNum,
        taken: occupiedSet.has(seatNum),
        details: getSeatDetails(seatNum, seatNum),
      });
    }
    rows.push({
      rowLetter: rowSeats[0]?.details?.rowLetter || "A",
      leftSide: rowSeats.slice(0, 5),
      rightSide: rowSeats.slice(5, 10),
    });
  }

  const previewSeatNum = hoveredSeat || selectedSeat;
  const previewInfo = previewSeatNum > 0 ? getSeatDetails(previewSeatNum, previewSeatNum) : null;

  const isPrimaryHighlighted =
    hoveredZoneId === primaryTier.id || (!hoveredZoneId && tier.id === primaryTier.id);
  const isSecondaryHighlighted =
    secondaryTier &&
    (hoveredZoneId === secondaryTier.id || (!hoveredZoneId && tier.id === secondaryTier.id));

  return (
    <div style={{ marginTop: "24px" }}>
      <AnimatePresence mode="wait">
        {viewMode === "zones" ? (
          <motion.div
            key="theater-zones-map"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
          >
            {/* Cabecera paso 2 - Plano de zonas */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "18px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span
                  style={{
                    width: "22px",
                    height: "22px",
                    borderRadius: "999px",
                    background: "#23252A",
                    color: "#F8FAFC",
                    fontSize: "12px",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  2
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: 700, color: "#F8FAFC" }}>
                  Elige tu asiento
                </span>
              </div>

              <span style={{ fontSize: "12px", color: "#8A8F98" }}>
                Haz clic en una zona del plano para elegir tu butaca
              </span>
            </div>

            {/* Ilustración SVG interactiva adaptada al tipo de recinto (Teatro / Festival / Estadio) */}
            <div style={{ display: "flex", justifyContent: "center", padding: "6px 0 10px" }}>
              {venueKind === "stadium" ? (
                (() => {
                  const findTier = (kw, fallbackIdx = 0) =>
                    eventTiers.find((t) => t.name.toLowerCase().includes(kw)) ||
                    eventTiers[fallbackIdx] ||
                    primaryTier;

                  const stands = {
                    tribunaAlta: { tierObj: findTier("tribuna alta", 1), label: "TRIBUNA ALTA" },
                    tribunaBaixa: { tierObj: findTier("tribuna baixa", 0), label: "TRIBUNA BAIXA" },
                    rioBaixo: { tierObj: findTier("río baixo", 2), label: "RÍO BAIXO" },
                    rioAlto: { tierObj: findTier("río alto", 3), label: "RÍO ALTO" },
                    gol: { tierObj: findTier("gol", 4), label: "GOL" },
                    marcadorBaixo: { tierObj: findTier("marcador baixo", 5), label: "MARCADOR BAIXO" },
                    marcadorAlto: { tierObj: findTier("marcador alto", 6), label: "MARCADOR ALTO" },
                  };

                  const matchedStandKey =
                    Object.keys(stands).find(
                      (k) => stands[k].tierObj && stands[k].tierObj.id === tier.id
                    ) || activeStandKey;
                  const highlightedStand = hoveredStandKey || matchedStandKey;

                  const isLit = (k) => highlightedStand === k;
                  const standFill = (k) => (isLit(k) ? "#0F2142" : "#181B22");
                  const standStroke = (k) => (isLit(k) ? "#3B82F6" : "#3F4451");
                  const standWidth = (k) => (isLit(k) ? "2.1" : "1.2");
                  const standFilter = (k) =>
                    isLit(k) ? "drop-shadow(0 0 10px rgba(59,130,246,0.38))" : "none";

                  return (
                    <svg
                      viewBox="0 0 500 356"
                      style={{ width: "100%", maxWidth: "470px", height: "auto", display: "block" }}
                      role="img"
                      aria-label="Plano oficial de gradas del Estadio Abanca-Balaídos"
                    >
                      {/* Perímetro exterior arquitectónico de Abanca-Balaídos */}
                      <path
                        d="M 92 10 L 408 10 L 488 86 L 488 270 L 408 346 L 92 346 L 12 270 L 12 86 Z"
                        fill="none"
                        stroke="#2B2F3A"
                        strokeWidth="1.4"
                      />

                      {/* TRIBUNA ALTA (Anillo superior Norte) */}
                      <g
                        onClick={() => handleEnterZone(stands.tribunaAlta.tierObj, "tribunaAlta")}
                        onMouseEnter={() => setHoveredStandKey("tribunaAlta")}
                        onMouseLeave={() => setHoveredStandKey(null)}
                        style={{ cursor: "pointer" }}
                      >
                        <path
                          d="M 108 20 L 392 20 L 400 50 L 100 50 Z"
                          fill={standFill("tribunaAlta")}
                          stroke={standStroke("tribunaAlta")}
                          strokeWidth={standWidth("tribunaAlta")}
                          strokeLinejoin="round"
                          style={{ transition: "fill 0.15s ease, stroke 0.15s ease", filter: standFilter("tribunaAlta") }}
                        />
                        <text x="250" y="39" textAnchor="middle" fill={isLit("tribunaAlta") ? "#FFFFFF" : "#CBD5E1"} fontSize="11" fontWeight="700" letterSpacing="1.1">
                          {stands.tribunaAlta.label} · {formatEURShort(stands.tribunaAlta.tierObj?.priceEUR)}
                        </text>
                      </g>

                      {/* TRIBUNA BAIXA (Anillo inferior Norte pegado al campo) */}
                      <g
                        onClick={() => handleEnterZone(stands.tribunaBaixa.tierObj, "tribunaBaixa")}
                        onMouseEnter={() => setHoveredStandKey("tribunaBaixa")}
                        onMouseLeave={() => setHoveredStandKey(null)}
                        style={{ cursor: "pointer" }}
                      >
                        <path
                          d="M 100 54 L 400 54 L 406 84 L 94 84 Z"
                          fill={standFill("tribunaBaixa")}
                          stroke={standStroke("tribunaBaixa")}
                          strokeWidth={standWidth("tribunaBaixa")}
                          strokeLinejoin="round"
                          style={{ transition: "fill 0.15s ease, stroke 0.15s ease", filter: standFilter("tribunaBaixa") }}
                        />
                        <text x="250" y="73" textAnchor="middle" fill={isLit("tribunaBaixa") ? "#FFFFFF" : "#CBD5E1"} fontSize="11" fontWeight="700" letterSpacing="1.1">
                          {stands.tribunaBaixa.label} · {formatEURShort(stands.tribunaBaixa.tierObj?.priceEUR)}
                        </text>
                      </g>

                      {/* RÍO BAIXO (Anillo inferior Sur pegado al campo) */}
                      <g
                        onClick={() => handleEnterZone(stands.rioBaixo.tierObj, "rioBaixo")}
                        onMouseEnter={() => setHoveredStandKey("rioBaixo")}
                        onMouseLeave={() => setHoveredStandKey(null)}
                        style={{ cursor: "pointer" }}
                      >
                        <path
                          d="M 94 272 L 406 272 L 400 302 L 100 302 Z"
                          fill={standFill("rioBaixo")}
                          stroke={standStroke("rioBaixo")}
                          strokeWidth={standWidth("rioBaixo")}
                          strokeLinejoin="round"
                          style={{ transition: "fill 0.15s ease, stroke 0.15s ease", filter: standFilter("rioBaixo") }}
                        />
                        <text x="250" y="291" textAnchor="middle" fill={isLit("rioBaixo") ? "#FFFFFF" : "#CBD5E1"} fontSize="11" fontWeight="700" letterSpacing="1.1">
                          {stands.rioBaixo.label} · {formatEURShort(stands.rioBaixo.tierObj?.priceEUR)}
                        </text>
                      </g>

                      {/* RÍO ALTO (Anillo superior Sur) */}
                      <g
                        onClick={() => handleEnterZone(stands.rioAlto.tierObj, "rioAlto")}
                        onMouseEnter={() => setHoveredStandKey("rioAlto")}
                        onMouseLeave={() => setHoveredStandKey(null)}
                        style={{ cursor: "pointer" }}
                      >
                        <path
                          d="M 100 306 L 400 306 L 392 336 L 108 336 Z"
                          fill={standFill("rioAlto")}
                          stroke={standStroke("rioAlto")}
                          strokeWidth={standWidth("rioAlto")}
                          strokeLinejoin="round"
                          style={{ transition: "fill 0.15s ease, stroke 0.15s ease", filter: standFilter("rioAlto") }}
                        />
                        <text x="250" y="325" textAnchor="middle" fill={isLit("rioAlto") ? "#FFFFFF" : "#CBD5E1"} fontSize="11" fontWeight="700" letterSpacing="1.1">
                          {stands.rioAlto.label} · {formatEURShort(stands.rioAlto.tierObj?.priceEUR)}
                        </text>
                      </g>

                      {/* GOL (Fondo Oeste - Izquierda) */}
                      <g
                        onClick={() => handleEnterZone(stands.gol.tierObj, "gol")}
                        onMouseEnter={() => setHoveredStandKey("gol")}
                        onMouseLeave={() => setHoveredStandKey(null)}
                        style={{ cursor: "pointer" }}
                      >
                        <path
                          d="M 28 100 L 84 92 L 84 264 L 28 256 Z"
                          fill={standFill("gol")}
                          stroke={standStroke("gol")}
                          strokeWidth={standWidth("gol")}
                          strokeLinejoin="round"
                          style={{ transition: "fill 0.15s ease, stroke 0.15s ease", filter: standFilter("gol") }}
                        />
                        <text
                          x="51"
                          y="178"
                          textAnchor="middle"
                          fill={isLit("gol") ? "#FFFFFF" : "#E2E8F0"}
                          fontSize="12.5"
                          fontWeight="700"
                          letterSpacing="1.8"
                          transform="rotate(-90 51 178)"
                        >
                          {stands.gol.label}
                        </text>
                        <text
                          x="69"
                          y="178"
                          textAnchor="middle"
                          fill={isLit("gol") ? "#93C5FD" : "#64748B"}
                          fontSize="10"
                          fontWeight="600"
                          transform="rotate(-90 69 178)"
                        >
                          {formatEURShort(stands.gol.tierObj?.priceEUR)}
                        </text>
                      </g>

                      {/* MARCADOR BAIXO (Anillo inferior Este - Derecha) */}
                      <g
                        onClick={() => handleEnterZone(stands.marcadorBaixo.tierObj, "marcadorBaixo")}
                        onMouseEnter={() => setHoveredStandKey("marcadorBaixo")}
                        onMouseLeave={() => setHoveredStandKey(null)}
                        style={{ cursor: "pointer" }}
                      >
                        <path
                          d="M 414 92 L 444 96 L 444 260 L 414 264 Z"
                          fill={standFill("marcadorBaixo")}
                          stroke={standStroke("marcadorBaixo")}
                          strokeWidth={standWidth("marcadorBaixo")}
                          strokeLinejoin="round"
                          style={{ transition: "fill 0.15s ease, stroke 0.15s ease", filter: standFilter("marcadorBaixo") }}
                        />
                        <text
                          x="429"
                          y="178"
                          textAnchor="middle"
                          fill={isLit("marcadorBaixo") ? "#FFFFFF" : "#CBD5E1"}
                          fontSize="9.8"
                          fontWeight="700"
                          letterSpacing="0.9"
                          transform="rotate(90 429 178)"
                        >
                          MARCADOR BAIXO
                        </text>
                      </g>

                      {/* MARCADOR ALTO (Anillo superior Este - Derecha) */}
                      <g
                        onClick={() => handleEnterZone(stands.marcadorAlto.tierObj, "marcadorAlto")}
                        onMouseEnter={() => setHoveredStandKey("marcadorAlto")}
                        onMouseLeave={() => setHoveredStandKey(null)}
                        style={{ cursor: "pointer" }}
                      >
                        <path
                          d="M 448 97 L 476 102 L 476 254 L 448 259 Z"
                          fill={standFill("marcadorAlto")}
                          stroke={standStroke("marcadorAlto")}
                          strokeWidth={standWidth("marcadorAlto")}
                          strokeLinejoin="round"
                          style={{ transition: "fill 0.15s ease, stroke 0.15s ease", filter: standFilter("marcadorAlto") }}
                        />
                        <text
                          x="462"
                          y="178"
                          textAnchor="middle"
                          fill={isLit("marcadorAlto") ? "#FFFFFF" : "#CBD5E1"}
                          fontSize="9.8"
                          fontWeight="700"
                          letterSpacing="0.9"
                          transform="rotate(90 462 178)"
                        >
                          MARCADOR ALTO
                        </text>
                      </g>

                      {/* Terreno de juego central de Abanca-Balaídos */}
                      <rect
                        x="104"
                        y="102"
                        width="292"
                        height="152"
                        rx="4"
                        fill="rgba(16, 185, 129, 0.08)"
                        stroke="rgba(52, 211, 153, 0.45)"
                        strokeWidth="1.4"
                      />
                      <line x1="250" y1="102" x2="250" y2="254" stroke="rgba(52, 211, 153, 0.35)" strokeWidth="1.2" />
                      <circle cx="250" cy="178" r="24" fill="none" stroke="rgba(52, 211, 153, 0.35)" strokeWidth="1.2" />
                      <circle cx="250" cy="178" r="2" fill="rgba(52, 211, 153, 0.6)" />
                      <rect x="104" y="136" width="38" height="84" fill="none" stroke="rgba(52, 211, 153, 0.35)" strokeWidth="1.2" />
                      <rect x="104" y="158" width="14" height="40" fill="none" stroke="rgba(52, 211, 153, 0.28)" strokeWidth="1" />
                      <rect x="358" y="136" width="38" height="84" fill="none" stroke="rgba(52, 211, 153, 0.35)" strokeWidth="1.2" />
                      <rect x="382" y="158" width="14" height="40" fill="none" stroke="rgba(52, 211, 153, 0.28)" strokeWidth="1" />
                      <text
                        x="250"
                        y="182"
                        textAnchor="middle"
                        fill="rgba(167, 243, 208, 0.65)"
                        fontSize="9.5"
                        fontWeight="700"
                        letterSpacing="2.4"
                      >
                        ABANCA-BALAÍDOS
                      </text>
                    </svg>
                  );
                })()
              ) : venueKind === "festival" ? (
                <svg
                  viewBox="0 0 420 385"
                  style={{ width: "100%", maxWidth: "390px", height: "auto", display: "block" }}
                  role="img"
                  aria-label="Plano interactivo del Auditorio do Monte do Gozo (O Son do Camiño)"
                >
                  {/* Contorno exterior del anfiteatro natural Monte do Gozo */}
                  <path
                    d="M 118 82 L 98 82 L 50 185 L 92 296 Q 124 334 156 364 L 166 346 Q 210 356 254 346 L 264 364 Q 296 334 328 296 L 370 185 L 322 82 L 302 82"
                    fill="none"
                    stroke="#3F4451"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />

                  {/* Escenarios gemelos Monte do Gozo (Xacobeo · Estrella Galicia) */}
                  <path
                    d="M 116 34 L 304 34 L 304 74 L 316 74 L 316 86 L 302 86 Q 210 140 118 86 L 104 86 L 104 74 L 116 74 Z"
                    fill="#1F222A"
                    stroke="#4B5563"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <line x1="210" y1="38" x2="210" y2="108" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
                  <text
                    x="162"
                    y="75"
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="9.5"
                    fontWeight="700"
                    letterSpacing="1.6"
                  >
                    XACOBEO
                  </text>
                  <text
                    x="258"
                    y="75"
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="9.5"
                    fontWeight="700"
                    letterSpacing="1.4"
                  >
                    ESTRELLA
                  </text>
                  <text
                    x="210"
                    y="96"
                    textAnchor="middle"
                    fill="#64748B"
                    fontSize="8.5"
                    fontWeight="600"
                    letterSpacing="2.4"
                  >
                    ESCENARIOS
                  </text>

                  {/* ZONA PRINCIPAL: Pista General */}
                  <g
                    onClick={() => handleEnterZone(primaryTier)}
                    onMouseEnter={() => setHoveredZoneId(primaryTier.id)}
                    onMouseLeave={() => setHoveredZoneId(null)}
                    style={{ cursor: "pointer" }}
                  >
                    <path
                      d="M 116 106 Q 210 154 304 106 L 320 106 L 358 185 L 322 278 L 288 260 L 132 260 L 98 278 L 62 185 L 100 106 Z"
                      fill={isPrimaryHighlighted ? "#0F2142" : "#1C1F27"}
                      stroke={isPrimaryHighlighted ? "#3B82F6" : "#4B5563"}
                      strokeWidth={isPrimaryHighlighted ? "2.4" : "1.5"}
                      strokeLinejoin="round"
                      style={{
                        transition: "fill 0.18s ease, stroke 0.18s ease",
                        filter: isPrimaryHighlighted
                          ? "drop-shadow(0 0 14px rgba(59, 130, 246, 0.35))"
                          : "none",
                      }}
                    />
                    <text
                      x="210"
                      y="194"
                      textAnchor="middle"
                      fill={isPrimaryHighlighted ? "#FFFFFF" : "#CBD5E1"}
                      fontSize="16.5"
                      fontWeight="700"
                    >
                      {primaryTier.name}
                    </text>
                    <text
                      x="210"
                      y="216"
                      textAnchor="middle"
                      fill={isPrimaryHighlighted ? "#93C5FD" : "#64748B"}
                      fontSize="12"
                      fontWeight="600"
                    >
                      {formatEURShort(primaryTier.priceEUR)} ·{" "}
                      {Math.max(0, primaryTier.totalSupply - primaryTier.sold)} libres
                    </text>
                  </g>

                  {/* ZONA VIP DETRÁS */}
                  {secondaryTier && (
                    <g
                      onClick={() => handleEnterZone(secondaryTier)}
                      onMouseEnter={() => setHoveredZoneId(secondaryTier.id)}
                      onMouseLeave={() => setHoveredZoneId(null)}
                      style={{ cursor: "pointer" }}
                    >
                      <path
                        d="M 138 272 L 282 272 L 306 306 L 266 336 Q 210 348 154 336 L 114 306 Z"
                        fill={isSecondaryHighlighted ? "#0F2142" : "#1C1F27"}
                        stroke={isSecondaryHighlighted ? "#3B82F6" : "#4B5563"}
                        strokeWidth={isSecondaryHighlighted ? "2.4" : "1.5"}
                        strokeLinejoin="round"
                        style={{
                          transition: "fill 0.18s ease, stroke 0.18s ease",
                          filter: isSecondaryHighlighted
                            ? "drop-shadow(0 0 14px rgba(59, 130, 246, 0.35))"
                            : "none",
                        }}
                      />
                      <text
                        x="210"
                        y="302"
                        textAnchor="middle"
                        fill={isSecondaryHighlighted ? "#FFFFFF" : "#CBD5E1"}
                        fontSize="13.5"
                        fontWeight="700"
                      >
                        {secondaryTier.name}
                      </text>
                      <text
                        x="210"
                        y="321"
                        textAnchor="middle"
                        fill={isSecondaryHighlighted ? "#93C5FD" : "#64748B"}
                        fontSize="11.5"
                        fontWeight="600"
                      >
                        {formatEURShort(secondaryTier.priceEUR)} ·{" "}
                        {Math.max(0, secondaryTier.totalSupply - secondaryTier.sold)} libres
                      </text>
                    </g>
                  )}
                </svg>
              ) : (
                <svg
                  viewBox="0 0 420 385"
                  style={{ width: "100%", maxWidth: "390px", height: "auto", display: "block" }}
                  role="img"
                  aria-label="Plano interactivo de zonas del teatro"
                >
                  {/* Contorno exterior del auditorio */}
                  <path
                    d="M 118 82 L 98 82 L 50 185 L 92 296 Q 124 334 156 364 L 166 346 Q 210 356 254 346 L 264 364 Q 296 334 328 296 L 370 185 L 322 82 L 302 82"
                    fill="none"
                    stroke="#3F4451"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />

                  {/* Bloque ESCENARIO */}
                  <path
                    d="M 130 34 L 290 34 L 290 74 L 306 74 L 306 86 L 296 86 Q 210 144 124 86 L 114 86 L 114 74 L 130 74 Z"
                    fill="#1F222A"
                    stroke="#4B5563"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <text
                    x="210"
                    y="81"
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="13.5"
                    fontWeight="700"
                    letterSpacing="3.5"
                  >
                    ESCENARIO
                  </text>

                  {/* ZONA PRINCIPAL (General / Platea) */}
                  <g
                    onClick={() => handleEnterZone(primaryTier)}
                    onMouseEnter={() => setHoveredZoneId(primaryTier.id)}
                    onMouseLeave={() => setHoveredZoneId(null)}
                    style={{ cursor: "pointer" }}
                  >
                    <path
                      d="M 116 106 Q 210 154 304 106 L 320 106 L 358 185 L 322 278 L 288 260 L 132 260 L 98 278 L 62 185 L 100 106 Z"
                      fill={isPrimaryHighlighted ? "#0F2142" : "#1C1F27"}
                      stroke={isPrimaryHighlighted ? "#3B82F6" : "#4B5563"}
                      strokeWidth={isPrimaryHighlighted ? "2.4" : "1.5"}
                      strokeLinejoin="round"
                      style={{
                        transition: "fill 0.18s ease, stroke 0.18s ease",
                        filter: isPrimaryHighlighted
                          ? "drop-shadow(0 0 14px rgba(59, 130, 246, 0.35))"
                          : "none",
                      }}
                    />
                    <text
                      x="210"
                      y="194"
                      textAnchor="middle"
                      fill={isPrimaryHighlighted ? "#FFFFFF" : "#CBD5E1"}
                      fontSize="17"
                      fontWeight="700"
                    >
                      {primaryTier.name}
                    </text>
                    <text
                      x="210"
                      y="216"
                      textAnchor="middle"
                      fill={isPrimaryHighlighted ? "#93C5FD" : "#64748B"}
                      fontSize="12"
                      fontWeight="600"
                    >
                      {formatEURShort(primaryTier.priceEUR)} ·{" "}
                      {Math.max(0, primaryTier.totalSupply - primaryTier.sold)} libres
                    </text>
                  </g>

                  {/* ZONA SECUNDARIA (VIP / Anfiteatro) */}
                  {secondaryTier && (
                    <g
                      onClick={() => handleEnterZone(secondaryTier)}
                      onMouseEnter={() => setHoveredZoneId(secondaryTier.id)}
                      onMouseLeave={() => setHoveredZoneId(null)}
                      style={{ cursor: "pointer" }}
                    >
                      <path
                        d="M 138 272 L 282 272 L 306 306 L 266 336 Q 210 348 154 336 L 114 306 Z"
                        fill={isSecondaryHighlighted ? "#0F2142" : "#1C1F27"}
                        stroke={isSecondaryHighlighted ? "#3B82F6" : "#4B5563"}
                        strokeWidth={isSecondaryHighlighted ? "2.4" : "1.5"}
                        strokeLinejoin="round"
                        style={{
                          transition: "fill 0.18s ease, stroke 0.18s ease",
                          filter: isSecondaryHighlighted
                            ? "drop-shadow(0 0 14px rgba(59, 130, 246, 0.35))"
                            : "none",
                        }}
                      />
                      <text
                        x="210"
                        y="302"
                        textAnchor="middle"
                        fill={isSecondaryHighlighted ? "#FFFFFF" : "#CBD5E1"}
                        fontSize="13.5"
                        fontWeight="700"
                      >
                        {secondaryTier.name}
                      </text>
                      <text
                        x="210"
                        y="321"
                        textAnchor="middle"
                        fill={isSecondaryHighlighted ? "#93C5FD" : "#64748B"}
                        fontSize="11.5"
                        fontWeight="600"
                      >
                        {formatEURShort(secondaryTier.priceEUR)} ·{" "}
                        {Math.max(0, secondaryTier.totalSupply - secondaryTier.sold)} libres
                      </text>
                    </g>
                  )}
                </svg>
              )}
            </div>

            {extraTiers.length > 0 && (
              <div style={{ display: "flex", justifyContent: "center", gap: "8px", flexWrap: "wrap", marginTop: "6px" }}>
                {extraTiers.map((et) => (
                  <button
                    key={et.id}
                    type="button"
                    className="ed-btn-ghost"
                    style={{ fontSize: "12px", padding: "6px 12px" }}
                    onClick={() => handleEnterZone(et)}
                  >
                    {et.name} ({formatEURShort(et.priceEUR)}) →
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="theater-seats-grid"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
          >
            {/* Cabecera paso 2 + Volver al plano + Leyenda */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "18px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <span
                  style={{
                    width: "22px",
                    height: "22px",
                    borderRadius: "999px",
                    background: "#23252A",
                    color: "#F8FAFC",
                    fontSize: "12px",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  2
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: 700, color: "#F8FAFC" }}>
                  {tier.name}
                </span>
                <button
                  type="button"
                  onClick={() => setViewMode("zones")}
                  style={{
                    background: "none",
                    border: "none",
                    padding: "2px 6px",
                    color: "#93C5FD",
                    fontSize: "12px",
                    fontFamily: "inherit",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <ArrowLeft size={12} />
                  Ver plano de zonas
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "16px",
                  flexWrap: "wrap",
                  fontSize: "12px",
                  color: "#94A3B8",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <span
                    style={{
                      width: "13px",
                      height: "13px",
                      borderRadius: "4px",
                      border: "1.5px solid rgba(255,255,255,0.45)",
                      background: "transparent",
                      display: "inline-block",
                    }}
                  />
                  Libre
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <span
                    style={{
                      width: "13px",
                      height: "13px",
                      borderRadius: "4px",
                      background: "#2D313B",
                      display: "inline-block",
                    }}
                  />
                  Ocupada
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "#E2E8F0" }}>
                  <span
                    style={{
                      width: "13px",
                      height: "13px",
                      borderRadius: "4px",
                      background: "#2563EB",
                      display: "inline-block",
                    }}
                  />
                  Tu asiento
                </span>
              </div>
            </div>

            {/* Cabecera visual según tipo de recinto al entrar en la zona */}
            <div style={{ textAlign: "center", marginBottom: "22px" }}>
              {venueKind === "stadium" ? (
                <div
                  style={{
                    maxWidth: "380px",
                    margin: "0 auto",
                    padding: "10px 16px 8px",
                    borderRadius: "10px 10px 2px 2px",
                    background:
                      "linear-gradient(180deg, rgba(16, 185, 129, 0.16) 0%, rgba(16, 185, 129, 0.02) 100%)",
                    borderTop: "2px solid rgba(52, 211, 153, 0.55)",
                    borderBottom: "1px dashed rgba(52, 211, 153, 0.28)",
                  }}
                >
                  <span
                    style={{
                      fontSize: "10.5px",
                      fontWeight: 700,
                      letterSpacing: "3.5px",
                      color: "#6ee7b7",
                    }}
                  >
                    TERRENO DE JUEGO · VISTA AL CAMPO
                  </span>
                </div>
              ) : (
                <svg
                  viewBox="0 0 360 32"
                  style={{ width: "100%", maxWidth: "360px", height: "30px", display: "block", margin: "0 auto" }}
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="fpMinStageLine" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="rgba(255,255,255,0)" />
                      <stop offset="22%" stopColor="rgba(255,255,255,0.45)" />
                      <stop offset="50%" stopColor="#FFFFFF" />
                      <stop offset="78%" stopColor="rgba(255,255,255,0.45)" />
                      <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 16 6 Q 180 18 344 6"
                    stroke="url(#fpMinStageLine)"
                    strokeWidth="2.2"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <text
                    x="180"
                    y="27"
                    textAnchor="middle"
                    fill="#CBD5E1"
                    fontSize="10"
                    fontWeight="600"
                    letterSpacing="4.5"
                  >
                    {venueKind === "festival" ? "ESCENARIO PRINCIPAL" : "ESCENARIO"}
                  </text>
                </svg>
              )}
            </div>

            {/* Bloques si >50 asientos */}
            {totalSectors > 1 && (
              <div style={{ display: "flex", justifyContent: "center", gap: "6px", flexWrap: "wrap", marginBottom: "14px" }}>
                {Array.from({ length: totalSectors }, (_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={sectorPage === idx ? "ed-btn-primary" : "ed-btn-ghost"}
                    style={{ padding: "4px 10px", fontSize: "11px" }}
                    onClick={() => setSectorPage(idx)}
                  >
                    Bloque {idx + 1} ({idx * seatsPerSector + 1}–{Math.min(totalSupply, (idx + 1) * seatsPerSector)})
                  </button>
                ))}
              </div>
            )}

            {/* Cabecera única de numeración de columnas + Filas */}
            <div style={{ display: "grid", gap: "10px", overflowX: "auto", paddingBottom: "4px" }}>
              {/* Fila de cabecera de números de asiento (1–5 | PASILLO | 6–10) */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "16px",
                  marginBottom: "2px",
                }}
              >
                <span style={{ width: "44px", flexShrink: 0 }} />
                <div style={{ display: "flex", gap: "10px" }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span
                      key={n}
                      style={{
                        width: "26px",
                        textAlign: "center",
                        fontSize: "10.5px",
                        fontWeight: 600,
                        color: "#64748B",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {n}
                    </span>
                  ))}
                </div>
                <span
                  style={{
                    width: "36px",
                    textAlign: "center",
                    fontSize: "9px",
                    fontWeight: 600,
                    letterSpacing: "0.08em",
                    color: "#475569",
                    flexShrink: 0,
                  }}
                >
                  PASILLO
                </span>
                <div style={{ display: "flex", gap: "10px" }}>
                  {[6, 7, 8, 9, 10].map((n) => (
                    <span
                      key={n}
                      style={{
                        width: "26px",
                        textAlign: "center",
                        fontSize: "10.5px",
                        fontWeight: 600,
                        color: "#64748B",
                        fontVariantNumeric: "tabular-nums",
                      }}
                    >
                      {n}
                    </span>
                  ))}
                </div>
                <span style={{ width: "44px", flexShrink: 0 }} />
              </div>

              {rows.map((row, rowIdx) => {
                const rowLabel =
                  venueKind === "stadium"
                    ? `Fila ${sectorPage * 5 + rowIdx + 1}`
                    : `Fila ${row.rowLetter}`;
                const rowShort =
                  venueKind === "stadium"
                    ? `F${sectorPage * 5 + rowIdx + 1}`
                    : row.rowLetter;

                const renderSeatBtn = (seat) => {
                  const isSelected = selectedSeat === seat.num;
                  const isHovered = hoveredSeat === seat.num;
                  const seatTooltip = `${rowLabel} · Asiento ${seat.details.seatNum} (${
                    seat.taken ? "Ocupada" : seat.details.puerta
                  })`;
                  return (
                    <motion.button
                      key={seat.num}
                      type="button"
                      disabled={seat.taken}
                      whileHover={seat.taken ? undefined : { scale: 1.12 }}
                      whileTap={seat.taken ? undefined : { scale: 0.94 }}
                      onMouseEnter={() => !seat.taken && setHoveredSeat(seat.num)}
                      onMouseLeave={() => setHoveredSeat(null)}
                      onClick={() => onSelectSeat && onSelectSeat(isSelected ? 0 : seat.num)}
                      aria-label={`${rowLabel} Asiento ${seat.details.seatNum} — ${
                        seat.taken ? "Ocupada" : "Libre"
                      }`}
                      title={seatTooltip}
                      style={{
                        width: "26px",
                        height: "26px",
                        borderRadius: "6px",
                        padding: 0,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "10px",
                        fontWeight: 700,
                        fontVariantNumeric: "tabular-nums",
                        color: isSelected
                          ? "#FFFFFF"
                          : isHovered
                          ? "#93C5FD"
                          : "transparent",
                        border: seat.taken
                          ? "1.5px solid #2D313B"
                          : isSelected
                          ? "1.5px solid #3B82F6"
                          : isHovered
                          ? "1.5px solid #60A5FA"
                          : "1.5px solid rgba(255,255,255,0.38)",
                        background: seat.taken
                          ? "#2D313B"
                          : isSelected
                          ? "#2563EB"
                          : "transparent",
                        boxShadow: isSelected ? "0 0 12px rgba(37, 99, 235, 0.55)" : "none",
                        cursor: seat.taken ? "not-allowed" : "pointer",
                        transition: "border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease",
                      }}
                    >
                      {seat.details.seatNum}
                    </motion.button>
                  );
                };

                return (
                  <div
                    key={`${sectorPage}-${row.rowLetter}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "16px",
                    }}
                  >
                    <span
                      style={{
                        width: "44px",
                        fontSize: "11px",
                        fontWeight: 600,
                        color: "#8A8F98",
                        textAlign: "right",
                        flexShrink: 0,
                      }}
                    >
                      {rowLabel}
                    </span>

                    <div style={{ display: "flex", gap: "10px" }}>
                      {row.leftSide.map(renderSeatBtn)}
                    </div>

                    <div
                      style={{
                        width: "36px",
                        display: "flex",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          width: "1px",
                          height: "14px",
                          background: "rgba(255,255,255,0.08)",
                        }}
                      />
                    </div>

                    <div style={{ display: "flex", gap: "10px" }}>
                      {row.rightSide.map(renderSeatBtn)}
                    </div>

                    <span
                      style={{
                        width: "44px",
                        fontSize: "11px",
                        fontWeight: 600,
                        color: "#475569",
                        textAlign: "left",
                        flexShrink: 0,
                      }}
                    >
                      {rowShort}
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              style={{
                marginTop: "14px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontSize: "12px",
                color: "#8A8F98",
              }}
            >
              <span>
                {previewInfo
                  ? `Selección: ${previewInfo.fila} · ${previewInfo.butaca} · ${previewInfo.sector} (${previewInfo.puerta})`
                  : "Haz clic en cualquier asiento libre o deja asignación automática."}
              </span>
              {selectedSeat > 0 && (
                <button
                  type="button"
                  className="lin-login-textbtn"
                  style={{ color: "#93C5FD" }}
                  onClick={() => onSelectSeat && onSelectSeat(0)}
                >
                  Asignar automáticamente
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
