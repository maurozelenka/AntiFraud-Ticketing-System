import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  ChevronDown,
  MapPin,
  Search,
  ShieldCheck,
} from "lucide-react";
import { fetchFromIPFSGateway } from "../services/ipfsService";
import { getEventBannerUrl } from "../services/demoStoreService";
import { computeAttendeeCommitment, formatEURShort, getSeatDetails } from "../utils/formatters";
import { getMerkleProof, verifyMerkleProof } from "../utils/merkle";
import { EDITORIAL_EASE } from "./MotionPrimitives";
import SeatMapPicker from "./SeatMapPicker";
import VenueMapCard from "./VenueMapCard";

function inferEventCategory(ev) {
  const txt = `${ev?.name || ""} ${ev?.venue || ""}`.toLowerCase();
  if (txt.includes("camiño") || txt.includes("festival")) return { key: "festivales", label: "Festival" };
  if (txt.includes("sinfón") || txt.includes("ópera") || txt.includes("opera") || txt.includes("teatro")) {
    return { key: "teatro", label: "Música clásica" };
  }
  if (txt.includes("estadio") || txt.includes("riazor") || txt.includes("partido")) {
    return { key: "deportes", label: "Deportes" };
  }
  return { key: "conciertos", label: "Concierto" };
}

export default function BuyTicketTab({
  account,
  balanceEUR,
  boughtPerEvent,
  events,
  tiers,
  tickets = [],
  selectedEventId,
  setSelectedEventId,
  selectedTierId,
  setSelectedTierId,
  loading,
  onFaucet,
  onSubmitBuy,
  onBuyResale,
  onOpenAuth,
}) {
  const [showEventList, setShowEventList] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("todos");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("todas");
  const [termsContent, setTermsContent] = useState("");
  const [posterContent, setPosterContent] = useState("");
  const [showGuarantee, setShowGuarantee] = useState(false);

  const [requestedSeat, setRequestedSeat] = useState(0);

  const activeEvent = events.find((e) => e.id === selectedEventId) || events[0] || null;
  const eventTiers = activeEvent ? tiers.filter((t) => t.eventId === activeEvent.id) : [];
  const activeTier = eventTiers.find((t) => t.id === selectedTierId) || eventTiers[0] || null;

  useEffect(() => {
    let cancelled = false;
    async function loadMeta() {
      if (!activeEvent) return;
      const [p, terms] = await Promise.all([
        fetchFromIPFSGateway(activeEvent.posterCID),
        fetchFromIPFSGateway(activeEvent.termsCID),
      ]);
      if (!cancelled) {
        setPosterContent(p);
        setTermsContent(terms);
      }
    }
    loadMeta();
    return () => {
      cancelled = true;
    };
  }, [activeEvent]);

  let posterJson = null;
  try {
    if (posterContent) posterJson = JSON.parse(posterContent);
  } catch {
    posterJson = null;
  }

  const remaining = activeTier ? Math.max(0, activeTier.totalSupply - activeTier.sold) : 0;
  const nowSec = Math.floor(Date.now() / 1000);
  const isPresalePhase = Boolean(activeEvent && nowSec < activeEvent.publicSaleStartTime);
  const isEventStarted = Boolean(activeEvent && nowSec >= activeEvent.eventStartTime);
  const hasWhitelist = Boolean(
    activeEvent?.presaleMerkleRoot && activeEvent.presaleMerkleRoot !== "0x" + "0".repeat(64)
  );

  const merkleStatus = useMemo(() => {
    if (!activeEvent || !isPresalePhase || !hasWhitelist) {
      return { required: false, eligible: true };
    }
    if (!account) return { required: true, eligible: false };
    const proof = getMerkleProof(activeEvent.presaleWhitelist || [], account);
    const eligible = verifyMerkleProof(proof, activeEvent.presaleMerkleRoot, account);
    return { required: true, eligible };
  }, [activeEvent, isPresalePhase, hasWhitelist, account]);

  const walletOwnedCount = activeEvent ? Number(boughtPerEvent?.[activeEvent.id] || 0) : 0;
  const maxPerWallet = activeEvent?.maxTicketsPerWallet || 4;
  const walletQuotaExhausted = account && walletOwnedCount >= maxPerWallet;

  const commitmentPreview = useMemo(
    () => computeAttendeeCommitment("", "", "fairpass2026"),
    []
  );

  const chosenSeatInfo = requestedSeat > 0 ? getSeatDetails(requestedSeat, requestedSeat) : null;

  // Vista listado editorial de Eventos (por defecto)
  if (showEventList) {
    const q = searchQuery.trim().toLowerCase();
    const visibleEvents = events.filter((ev) => {
      const cat = inferEventCategory(ev);
      if (categoryFilter !== "todos" && cat.key !== categoryFilter) return false;
      if (q && !`${ev.name} ${ev.venue} ${ev.date} ${cat.label}`.toLowerCase().includes(q)) {
        return false;
      }
      if (dateFilter === "proximos" && nowSec >= Number(ev.eventStartTime || 0)) return false;
      if (dateFilter === "celebrados" && nowSec < Number(ev.eventStartTime || 0)) return false;
      return true;
    });

    const categories = [
      ["todos", "Todos"],
      ["conciertos", "Conciertos"],
      ["festivales", "Festivales"],
      ["teatro", "Teatro"],
      ["deportes", "Deportes"],
    ];

    return (
      <section>
        <div style={{ marginBottom: "28px" }}>
          <h1
            style={{
              margin: "0 0 10px",
              fontSize: "clamp(2rem, 3.6vw, 2.75rem)",
              fontWeight: 800,
              color: "#FFFFFF",
              letterSpacing: "-0.03em",
              lineHeight: 1.08,
            }}
          >
            Eventos
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: "14.5px",
              color: "#94A3B8",
              lineHeight: 1.55,
              maxWidth: "46ch",
            }}
          >
            Descubre conciertos, festivales y más. Compra tus entradas de forma segura y sin complicaciones.
          </p>
        </div>

        {/* Barra de filtros: categorías + buscador + selector de fechas */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
            flexWrap: "wrap",
            marginBottom: "22px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "22px", flexWrap: "wrap" }}>
            {categories.map(([key, label]) => {
              const active = categoryFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategoryFilter(key)}
                  style={{
                    background: "none",
                    border: "none",
                    borderBottom: active ? "2px solid #3B82F6" : "2px solid transparent",
                    padding: "6px 0 8px",
                    color: active ? "#FFFFFF" : "#94A3B8",
                    fontSize: "13.5px",
                    fontWeight: active ? 600 : 500,
                    fontFamily: "inherit",
                    cursor: "pointer",
                    transition: "color 0.15s ease, border-color 0.15s ease",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
            <div style={{ position: "relative" }}>
              <Search
                size={14}
                style={{
                  position: "absolute",
                  left: "13px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#64748B",
                  pointerEvents: "none",
                }}
              />
              <input
                type="text"
                placeholder="Buscar evento..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: "220px",
                  height: "36px",
                  padding: "0 14px 0 36px",
                  borderRadius: "999px",
                  border: "1px solid rgba(255,255,255,0.12)",
                  background: "transparent",
                  color: "#F8FAFC",
                  fontSize: "13px",
                  fontFamily: "inherit",
                  outline: "none",
                }}
              />
            </div>

            <div style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
              <Calendar
                size={14}
                style={{
                  position: "absolute",
                  left: "8px",
                  color: "#94A3B8",
                  pointerEvents: "none",
                }}
              />
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                style={{
                  appearance: "none",
                  background: "transparent",
                  border: "none",
                  color: "#E2E8F0",
                  fontSize: "13px",
                  fontFamily: "inherit",
                  fontWeight: 500,
                  padding: "6px 22px 6px 28px",
                  cursor: "pointer",
                  outline: "none",
                }}
              >
                <option value="todas" style={{ background: "#0B0E14", color: "#F8FAFC" }}>
                  Todas las fechas
                </option>
                <option value="proximos" style={{ background: "#0B0E14", color: "#F8FAFC" }}>
                  Próximos
                </option>
                <option value="celebrados" style={{ background: "#0B0E14", color: "#F8FAFC" }}>
                  Celebrados
                </option>
              </select>
              <ChevronDown
                size={13}
                style={{
                  position: "absolute",
                  right: "4px",
                  color: "#94A3B8",
                  pointerEvents: "none",
                }}
              />
            </div>
          </div>
        </div>

        {/* Lista horizontal editorial */}
        {visibleEvents.length === 0 ? (
          <div
            style={{
              padding: "40px 20px",
              textAlign: "center",
              color: "#64748B",
              borderTop: "1px solid rgba(255,255,255,0.08)",
              fontSize: "13.5px",
            }}
          >
            No hemos encontrado eventos que coincidan con tu búsqueda.
          </div>
        ) : (
          <div>
            {visibleEvents.map((ev) => {
              const evTiers = tiers.filter((t) => t.eventId === ev.id);
              const cat = inferEventCategory(ev);
              return (
                <motion.button
                  key={ev.id}
                  type="button"
                  whileHover={{ x: 4 }}
                  transition={{ duration: 0.18, ease: EDITORIAL_EASE }}
                  onClick={() => {
                    setSelectedEventId(ev.id);
                    setRequestedSeat(0);
                    if (evTiers[0]) setSelectedTierId(evTiers[0].id);
                    setShowEventList(false);
                  }}
                  style={{
                    width: "100%",
                    background: "transparent",
                    border: "none",
                    borderBottom: "1px solid rgba(255,255,255,0.08)",
                    padding: "18px 4px",
                    display: "grid",
                    gridTemplateColumns: "160px minmax(200px, 1.3fr) minmax(200px, 1fr) 28px",
                    gap: "24px",
                    alignItems: "center",
                    textAlign: "left",
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  <div
                    style={{
                      width: "160px",
                      height: "84px",
                      borderRadius: "10px",
                      overflow: "hidden",
                      background: "#11141B",
                      flexShrink: 0,
                    }}
                  >
                    <img
                      src={getEventBannerUrl(ev)}
                      alt={ev.name}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </div>

                  <div>
                    <div style={{ fontSize: "16px", fontWeight: 700, color: "#FFFFFF", letterSpacing: "-0.01em" }}>
                      {ev.name}
                    </div>
                    <div style={{ fontSize: "12.5px", color: "#8A8F98", marginTop: "4px" }}>
                      {cat.label}
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: "6px", fontSize: "12.5px", color: "#CBD5E1" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                      <Calendar size={13} style={{ color: "#8A8F98", flexShrink: 0 }} />
                      {ev.date}
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", color: "#94A3B8" }}>
                      <MapPin size={13} style={{ color: "#8A8F98", flexShrink: 0 }} />
                      {ev.venue}
                    </span>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", color: "#CBD5E1" }}>
                    <ArrowRight size={17} />
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  if (!activeEvent) return null;

  return (
    <section>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.45fr) minmax(300px, 0.95fr)",
          gap: "44px",
          alignItems: "start",
        }}
      >
        {/* COLUMNA IZQUIERDA */}
        <div style={{ minWidth: 0 }}>
          <button
            type="button"
            onClick={() => setShowEventList(true)}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              color: "#94A3B8",
              fontSize: "12.5px",
              fontFamily: "inherit",
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              marginBottom: "14px",
            }}
          >
            <ArrowLeft size={14} />
            Volver a eventos
          </button>

          {/* Cartel editorial horizontal del evento */}
          {(() => {
            const cat = inferEventCategory(activeEvent);
            const parts = activeEvent.name.split("·");
            const mainTitle = parts[0].trim();
            const subTitle = parts[1]?.trim() || activeEvent.venue;
            return (
              <div
                style={{
                  position: "relative",
                  height: "168px",
                  borderRadius: "16px",
                  overflow: "hidden",
                  marginBottom: "16px",
                  border: "1px solid rgba(255,255,255,0.08)",
                  background: "#0B0E14",
                }}
              >
                <img
                  src={getEventBannerUrl(activeEvent)}
                  alt={activeEvent.name}
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    objectPosition: "center",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background:
                      "linear-gradient(90deg, rgba(10,13,22,0.95) 0%, rgba(10,13,22,0.8) 48%, rgba(10,13,22,0.12) 100%)",
                  }}
                />
                <div
                  style={{
                    position: "relative",
                    zIndex: 2,
                    height: "100%",
                    padding: "24px 28px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    maxWidth: "74%",
                  }}
                >
                  <div
                    style={{
                      fontSize: "10.5px",
                      fontWeight: 700,
                      letterSpacing: "0.24em",
                      textTransform: "uppercase",
                      color: "#CBD5E1",
                      marginBottom: "6px",
                    }}
                  >
                    {cat.label}
                  </div>
                  <h1
                    style={{
                      margin: "0 0 6px",
                      fontSize: "clamp(1.5rem, 2.5vw, 2.05rem)",
                      fontWeight: 800,
                      color: "#FFFFFF",
                      letterSpacing: "-0.025em",
                      lineHeight: 1.1,
                    }}
                  >
                    {mainTitle}
                  </h1>
                  <div style={{ fontSize: "14px", color: "#CBD5E1", fontWeight: 500 }}>
                    {subTitle}
                  </div>
                  <div
                    style={{
                      marginTop: "12px",
                      width: "34px",
                      height: "2.5px",
                      borderRadius: "999px",
                      background: "#3B82F6",
                    }}
                  />
                </div>
              </div>
            );
          })()}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "18px",
              flexWrap: "wrap",
              fontSize: "13px",
              color: "#94A3B8",
              marginBottom: "12px",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <MapPin size={14} /> {activeEvent.venue}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <Calendar size={14} /> {activeEvent.date}
            </span>
          </div>

          {posterJson?.descripcion && (
            <p
              style={{
                margin: "0 0 24px",
                fontSize: "13.5px",
                color: "#8A8F98",
                lineHeight: 1.55,
                maxWidth: "60ch",
              }}
            >
              {posterJson.descripcion}
            </p>
          )}

          {merkleStatus.required && (
            <div
              style={{
                marginBottom: "18px",
                fontSize: "13px",
                color: merkleStatus.eligible ? "#94A3B8" : "#fca5a5",
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <span
                style={{
                  width: "7px",
                  height: "7px",
                  borderRadius: "999px",
                  background: merkleStatus.eligible ? "#4ade80" : "#f87171",
                  flexShrink: 0,
                }}
              />
              <span>
                {merkleStatus.eligible
                  ? "Acceso prioritario del Club de Fans verificado para tu cuenta."
                  : account
                  ? "Preventa exclusiva del Club de Fans: tu cuenta aún no tiene acceso a esta fase."
                  : "Preventa exclusiva para miembros del Club de Fans. Inicia sesión para comprobar tu acceso."}
              </span>
            </div>
          )}

          <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "22px" }}>
            {/* PASO 1: ELIGE TU ZONA */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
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
                  1
                </span>
                <span style={{ fontSize: "15.5px", fontWeight: 700, color: "#F8FAFC" }}>
                  Elige tu zona
                </span>
              </div>
              {account && (
                <span style={{ fontSize: "12px", color: walletQuotaExhausted ? "#fca5a5" : "#64748B" }}>
                  {walletOwnedCount}/{maxPerWallet} entradas máx.
                </span>
              )}
            </div>

            <div>
              {eventTiers.map((tier) => {
                const tierRem = Math.max(0, tier.totalSupply - tier.sold);
                const isSelected = activeTier && tier.id === activeTier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      setSelectedTierId(tier.id);
                      setRequestedSeat(0);
                    }}
                    style={{
                      width: "100%",
                      background: "transparent",
                      border: "none",
                      borderBottom: "1px solid rgba(255,255,255,0.07)",
                      padding: "16px 4px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "16px",
                      cursor: "pointer",
                      textAlign: "left",
                      fontFamily: "inherit",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                      {/* Radio circle minimalista */}
                      <span
                        style={{
                          width: "18px",
                          height: "18px",
                          borderRadius: "999px",
                          border: isSelected ? "2px solid #2563EB" : "1.5px solid #64748B",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                          transition: "border-color 0.15s ease",
                        }}
                      >
                        {isSelected && (
                          <span
                            style={{
                              width: "8px",
                              height: "8px",
                              borderRadius: "999px",
                              background: "#3B82F6",
                            }}
                          />
                        )}
                      </span>

                      <div>
                        <div style={{ fontSize: "15px", fontWeight: 700, color: "#FFFFFF" }}>
                          {tier.name}
                        </div>
                        <div style={{ fontSize: "12px", color: "#8A8F98", marginTop: "3px" }}>
                          Quedan {tierRem} de {tier.totalSupply} plazas · Precio máximo en reventa:{" "}
                          {formatEURShort(tier.maxResaleEUR)}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: "16px",
                        fontWeight: 700,
                        color: "#FFFFFF",
                        fontVariantNumeric: "tabular-nums",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatEURShort(tier.priceEUR)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* PASO 2: PLANO DE ZONAS Y ASIENTOS */}
            {activeTier && !isEventStarted && !activeEvent.cancelled && (
              <SeatMapPicker
                event={activeEvent}
                eventTiers={eventTiers}
                tier={activeTier}
                tickets={tickets}
                selectedSeat={requestedSeat}
                onSelectSeat={setRequestedSeat}
                onSelectTier={(tierId) => {
                  setSelectedTierId(tierId);
                  setRequestedSeat(0);
                }}
              />
            )}

            {/* ENTRADAS EN REVENTA VERIFICADA PARA ESTE EVENTO */}
            {(() => {
              const eventResales = tickets.filter(
                (t) =>
                  t.eventId === activeEvent.id &&
                  t.isForSale &&
                  !t.isUsed &&
                  !t.refunded &&
                  !activeEvent.cancelled &&
                  nowSec < Number(activeEvent.resaleDeadline || 0)
              );
              if (eventResales.length === 0) return null;
              return (
                <div style={{ marginTop: "32px", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "22px" }}>
                  <div style={{ fontSize: "15px", fontWeight: 700, color: "#F8FAFC", marginBottom: "4px" }}>
                    Entradas de otros asistentes (Reventa oficial)
                  </div>
                  <div style={{ fontSize: "12.5px", color: "#8A8F98", marginBottom: "14px" }}>
                    Verificadas por FairPass con precio limitado al +{activeEvent.maxMarkupPercentage}% sobre el oficial.
                  </div>
                  <div>
                    {eventResales.map((rt) => {
                      const rtTier = tiers.find((tr) => tr.id === rt.tierId);
                      const rtSeat = getSeatDetails(rt.id, rt.seatNumber);
                      const isMine =
                        account && rt.owner.toLowerCase() === account.toLowerCase();
                      return (
                        <div
                          key={rt.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "14px",
                            padding: "14px 4px",
                            borderBottom: "1px solid rgba(255,255,255,0.07)",
                          }}
                        >
                          <div>
                            <div style={{ fontSize: "14px", fontWeight: 700, color: "#FFFFFF" }}>
                              {rtTier?.name || "Entrada"} · {rtSeat.fila}, {rtSeat.butaca}
                            </div>
                            <div style={{ fontSize: "12px", color: "#8A8F98", marginTop: "2px" }}>
                              {isMine ? "Tu entrada publicada en reventa" : "Revende un asistente verificado"}
                            </div>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                            <strong style={{ fontSize: "15px", color: "#FFFFFF", fontVariantNumeric: "tabular-nums" }}>
                              {formatEURShort(rt.resalePriceEUR)}
                            </strong>
                            {!isMine && onBuyResale && (
                              <button
                                type="button"
                                disabled={loading}
                                onClick={() => onBuyResale(rt)}
                                style={{
                                  height: "34px",
                                  padding: "0 16px",
                                  borderRadius: "999px",
                                  border: "none",
                                  background: "#FFFFFF",
                                  color: "#09090B",
                                  fontFamily: "inherit",
                                  fontSize: "12.5px",
                                  fontWeight: 700,
                                  cursor: loading ? "not-allowed" : "pointer",
                                }}
                              >
                                Comprar
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* MAPA GOOGLE MAPS (debajo de las butacas) */}
            <div style={{ marginTop: "32px" }}>
              <VenueMapCard
                venue={activeEvent.venue}
                eventName={activeEvent.name}
                gateLabel={chosenSeatInfo ? chosenSeatInfo.puerta : ""}
                sectorLabel={chosenSeatInfo ? chosenSeatInfo.sector : ""}
              />
            </div>

            {/* ACORDEÓN DE CONDICIONES */}
            <div style={{ marginTop: "20px", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "14px" }}>
              <button
                type="button"
                className="fp-accordion-trigger"
                onClick={() => setShowGuarantee((s) => !s)}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <ShieldCheck size={15} style={{ color: "#60a5fa" }} />
                  Condiciones oficiales y garantía de devolución
                </span>
                <ChevronDown
                  size={15}
                  style={{
                    transform: showGuarantee ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 0.2s ease",
                  }}
                />
              </button>

              <AnimatePresence>
                {showGuarantee && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                    style={{ overflow: "hidden" }}
                  >
                    <div style={{ paddingTop: "10px", fontSize: "12.5px", color: "#94A3B8", lineHeight: 1.65 }}>
                      {termsContent ? (
                        <ul style={{ margin: 0, paddingLeft: "18px", display: "grid", gap: "5px" }}>
                          <li>Si el evento se cancela, recuperas el 100% del precio oficial en tu saldo.</li>
                          <li>Si no puedes asistir, puedes revender tu entrada con un tope máximo del +{activeEvent.maxMarkupPercentage}%.</li>
                          <li>Tu entrada incluye un código anticopias de 60 segundos y se guarda como recuerdo tras asistir.</li>
                        </ul>
                      ) : (
                        <p style={{ margin: 0 }}>Condiciones verificadas por el organizador.</p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA: RESUMEN DE TU COMPRA */}
        <form
          onSubmit={(e) =>
            onSubmitBuy(e, activeEvent, activeTier, {
              requestedSeat,
              attendeeCommitment: commitmentPreview,
            })
          }
          style={{
            borderLeft: "1px solid rgba(255,255,255,0.08)",
            paddingLeft: "36px",
            position: "sticky",
            top: "92px",
          }}
        >
          <div style={{ fontSize: "13px", color: "#94A3B8", marginBottom: "6px" }}>
            Resumen de tu compra
          </div>
          <h2
            style={{
              margin: "0 0 22px",
              fontSize: "22px",
              fontWeight: 800,
              color: "#FFFFFF",
              letterSpacing: "-0.02em",
            }}
          >
            {activeTier?.name || "Selecciona una zona"}
          </h2>

          <div style={{ display: "grid", fontSize: "13px" }}>
            <div className="ed-summary-row">
              <span style={{ color: "#8A8F98" }}>Evento</span>
              <strong style={{ color: "#F8FAFC" }}>{activeEvent.name}</strong>
            </div>
            <div className="ed-summary-row">
              <span style={{ color: "#8A8F98" }}>Localidad</span>
              <strong style={{ color: "#F8FAFC" }}>
                {chosenSeatInfo
                  ? `${chosenSeatInfo.fila} · ${chosenSeatInfo.butaca} (${chosenSeatInfo.puerta})`
                  : activeEvent.venue}
              </strong>
            </div>
            <div className="ed-summary-row" style={{ borderBottom: "none" }}>
              <span style={{ color: "#8A8F98" }}>Reventa protegida</span>
              <span style={{ color: "#CBD5E1" }}>Máx. +{activeEvent.maxMarkupPercentage}% del precio</span>
            </div>
          </div>

          <div
            style={{
              borderTop: "1px solid rgba(255,255,255,0.08)",
              marginTop: "20px",
              paddingTop: "18px",
              marginBottom: "18px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
            }}
          >
            <span style={{ fontSize: "15px", fontWeight: 700, color: "#F8FAFC" }}>Total a pagar</span>
            <span
              style={{
                fontSize: "24px",
                fontWeight: 800,
                color: "#FFFFFF",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {activeTier ? formatEURShort(activeTier.priceEUR) : "—"}
            </span>
          </div>

          <button
            type="submit"
            disabled={
              loading ||
              activeEvent.cancelled ||
              isEventStarted ||
              !activeTier ||
              remaining === 0 ||
              walletQuotaExhausted ||
              (merkleStatus.required && !merkleStatus.eligible)
            }
            style={{
              width: "100%",
              height: "48px",
              borderRadius: "999px",
              border: "none",
              background: "#FFFFFF",
              color: "#09090B",
              fontFamily: "inherit",
              fontSize: "14.5px",
              fontWeight: 700,
              cursor:
                loading ||
                activeEvent.cancelled ||
                isEventStarted ||
                !activeTier ||
                remaining === 0 ||
                walletQuotaExhausted ||
                (merkleStatus.required && !merkleStatus.eligible)
                  ? "not-allowed"
                  : "pointer",
              opacity:
                loading ||
                activeEvent.cancelled ||
                isEventStarted ||
                !activeTier ||
                remaining === 0 ||
                walletQuotaExhausted ||
                (merkleStatus.required && !merkleStatus.eligible)
                  ? 0.45
                  : 1,
              transition: "transform 0.15s ease, opacity 0.15s ease",
            }}
          >
            {activeEvent.cancelled
              ? "Evento cancelado"
              : isEventStarted
              ? "Evento ya celebrado"
              : remaining === 0
              ? "Entradas agotadas"
              : walletQuotaExhausted
              ? `Límite de ${maxPerWallet} entradas alcanzado`
              : merkleStatus.required && !merkleStatus.eligible
              ? "Exclusivo Club de Fans"
              : loading
              ? "Confirmando tu entrada..."
              : "Comprar entrada"}
          </button>

          <div
            style={{
              marginTop: "12px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "12px",
              color: "#64748B",
            }}
          >
            {account ? (
              <>
                <span>Pago directo verificado con tu cartera MetaMask</span>
              </>
            ) : (
              <>
                <span>Inicia sesión para completar tu compra</span>
                <button
                  type="button"
                  className="lin-login-textbtn"
                  style={{ color: "#93C5FD" }}
                  onClick={onOpenAuth}
                >
                  Iniciar sesión
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
