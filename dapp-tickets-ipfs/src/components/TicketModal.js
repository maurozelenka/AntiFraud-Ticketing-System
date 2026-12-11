import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  MoreHorizontal,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Undo2,
} from "lucide-react";
import { getEventBannerUrl } from "../services/demoStoreService";
import {
  formatEURShort,
  getSeatDetails,
} from "../utils/formatters";
import VenueMapCard from "./VenueMapCard";
import { EDITORIAL_EASE } from "./MotionPrimitives";

export default function TicketModal({
  ticket,
  events = [],
  tiers = [],
  account,
  signedPass,
  loading = false,
  onSignAntiCopyPass,
  onListResale,
  onCancelResale,
  onClaimRefund,
  onClose,
}) {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [activeDrawer, setActiveDrawer] = useState(null); // null | "map" | "resale" | "more"
  const [resaleInput, setResaleInput] = useState("");
  const [copiedMsg, setCopiedMsg] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setActiveDrawer(null);
    setCopiedMsg(false);
    if (ticket) {
      const tr = tiers.find((t) => t.id === ticket.tierId);
      setResaleInput(tr?.maxResaleEUR || ticket.originalPriceEUR || "");
    }
  }, [ticket, tiers]);

  if (!ticket) return null;

  const ev = events.find((e) => e.id === ticket.eventId);
  const tier = tiers.find((t) => t.id === ticket.tierId);
  const seat = getSeatDetails(ticket.id, ticket.seatNumber);
  const banner = getEventBannerUrl(ev);

  const isOwner = Boolean(
    account && ticket.owner && account.toLowerCase() === ticket.owner.toLowerCase()
  );
  const isCancelled = Boolean(ev?.cancelled);
  const isFrozen = Boolean(ev && nowSec >= Number(ev.resaleDeadline || 0));
  const passRemaining = signedPass ? Math.max(0, Number(signedPass.deadline || 0) - nowSec) : 0;
  const passValid = Boolean(signedPass && passRemaining > 0);

  const qrPayload = passValid
    ? JSON.stringify({
        t: signedPass.ticketId,
        e: signedPass.eventId,
        n: signedPass.nonce,
        d: signedPass.deadline,
        s: signedPass.signature,
      })
    : `fairpass://v3/e/${ticket.eventId}/t/${ticket.id}/s/${seat.seatNumber}`;

  const shortCode = `FP-${String(ticket.id).padStart(2, "0")}${(ticket.owner || "0000")
    .slice(2, 6)
    .toUpperCase()}`;

  async function handleShare() {
    const text = `Mi entrada FairPass para ${ev?.name || "el evento"} · ${ev?.date || ""} en ${ev?.venue || ""} (${shortCode})`;
    try {
      if (navigator.share) {
        await navigator.share({ title: ev?.name || "FairPass", text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setCopiedMsg(true);
        setTimeout(() => setCopiedMsg(false), 2200);
      }
    } catch {
      // ignore user cancel
    }
  }

  let statusPill = {
    bg: "#DCFCE7",
    color: "#15803D",
    icon: <CheckCircle2 size={14} />,
    text: passValid ? `Código activo · ${passRemaining}s` : "Entrada válida",
  };
  if (ticket.refunded) {
    statusPill = { bg: "#E2E8F0", color: "#475569", icon: <Clock size={14} />, text: "Reembolsada" };
  } else if (isCancelled) {
    statusPill = { bg: "#FEE2E2", color: "#B91C1C", icon: <Undo2 size={14} />, text: "Evento cancelado" };
  } else if (ticket.isUsed) {
    statusPill = { bg: "#DBEAFE", color: "#1D4ED8", icon: <Sparkles size={14} />, text: "Recuerdo guardado" };
  } else if (ticket.isForSale) {
    statusPill = {
      bg: "#DBEAFE",
      color: "#1D4ED8",
      icon: <RefreshCw size={13} />,
      text: `En reventa · ${formatEURShort(ticket.resalePriceEUR)}`,
    };
  }

  const circleBtnStyle = (active) => ({
    width: "48px",
    height: "48px",
    borderRadius: "999px",
    border: active ? "1px solid #60A5FA" : "1px solid rgba(255,255,255,0.18)",
    background: active ? "rgba(37, 99, 235, 0.25)" : "rgba(255,255,255,0.04)",
    color: "#F8FAFC",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    transition: "all 0.16s ease",
  });

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        top: "64px",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 80,
        background:
          "radial-gradient(ellipse 65% 55% at 50% 35%, rgba(30, 58, 138, 0.28), #060709 72%)",
        backdropFilter: "blur(12px)",
        overflowY: "auto",
        padding: "18px 20px 44px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      {/* Barra superior Volver */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: "820px",
          marginBottom: "14px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            padding: "6px 0",
            color: "#CBD5E1",
            fontFamily: "inherit",
            fontSize: "13.5px",
            fontWeight: 500,
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <ArrowLeft size={16} />
          Volver a Mis Entradas
        </button>

        {copiedMsg && (
          <span style={{ fontSize: "12px", color: "#6ee7b7", fontWeight: 600 }}>
            ✓ Resumen copiado al portapapeles
          </span>
        )}
      </div>

      {/* PASE FÍSICO ESTILO APPLE WALLET */}
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.26, ease: EDITORIAL_EASE }}
        style={{
          width: "100%",
          maxWidth: "372px",
          flexShrink: 0,
          borderRadius: "24px",
          overflow: "hidden",
          boxShadow: "0 30px 90px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255,255,255,0.1)",
          background: "#FFFFFF",
          position: "relative",
        }}
      >
        {/* MITAD SUPERIOR OSCURA CON FOTO DEL EVENTO */}
        <div
          style={{
            position: "relative",
            background: "#0B1120",
            padding: "86px 24px 22px",
            color: "#FFFFFF",
            overflow: "hidden",
          }}
        >
          <img
            src={banner}
            alt={ev?.name || ""}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center top",
              opacity: 0.65,
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(180deg, rgba(15,23,42,0.22) 0%, rgba(15,23,42,0.82) 52%, #0F172A 86%)",
            }}
          />

          <div style={{ position: "relative", zIndex: 2 }}>
            <h2
              style={{
                margin: "0 0 12px",
                fontSize: "24px",
                fontWeight: 800,
                color: "#FFFFFF",
                lineHeight: 1.12,
                letterSpacing: "-0.025em",
              }}
            >
              {ev?.name || `Evento #${ticket.eventId}`}
            </h2>

            <div style={{ display: "grid", gap: "6px", fontSize: "12.5px", color: "#CBD5E1" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Calendar size={13} style={{ color: "#94A3B8", flexShrink: 0 }} />
                <span>{ev?.date || "Fecha por confirmar"}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <MapPin size={13} style={{ color: "#94A3B8", flexShrink: 0 }} />
                <span>
                  {ev?.venue || ""} · {seat.fila}, {seat.butaca} ({seat.puerta})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* LÍNEA PERFORADA CON MUESCAS LATERALES */}
        <div
          style={{
            position: "relative",
            height: "1px",
            background: "#FFFFFF",
            borderTop: "2px dashed rgba(148, 163, 184, 0.35)",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              left: "-12px",
              top: "-12px",
              width: "24px",
              height: "24px",
              borderRadius: "999px",
              background: "#07090E",
            }}
          />
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              right: "-12px",
              top: "-12px",
              width: "24px",
              height: "24px",
              borderRadius: "999px",
              background: "#07090E",
            }}
          />
        </div>

        {/* MITAD INFERIOR BLANCA CON QR + ESTADO + ID */}
        <div
          style={{
            background: "#FFFFFF",
            padding: "22px 24px 22px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
          }}
        >
          <div
            onClick={() => {
              if (isOwner && !ticket.isUsed && !ticket.refunded && !isCancelled && onSignAntiCopyPass) {
                onSignAntiCopyPass(ticket);
              }
            }}
            title={isOwner && !ticket.isUsed ? "Pulsa para activar el código anticopias de 60 s" : undefined}
            style={{
              padding: "4px",
              cursor: isOwner && !ticket.isUsed && !isCancelled ? "pointer" : "default",
            }}
          >
            <QRCodeSVG value={qrPayload} size={162} level="M" bgColor="#FFFFFF" fgColor="#09090B" />
          </div>

          <button
            type="button"
            disabled={!isOwner || ticket.isUsed || ticket.refunded || isCancelled || loading}
            onClick={() => onSignAntiCopyPass && onSignAntiCopyPass(ticket)}
            style={{
              marginTop: "14px",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 15px",
              borderRadius: "999px",
              border: "none",
              background: statusPill.bg,
              color: statusPill.color,
              fontFamily: "inherit",
              fontSize: "12.5px",
              fontWeight: 700,
              cursor:
                isOwner && !ticket.isUsed && !ticket.refunded && !isCancelled
                  ? "pointer"
                  : "default",
            }}
          >
            {statusPill.icon}
            {statusPill.text}
          </button>

          <div style={{ marginTop: "12px", fontSize: "11px", color: "#64748B", fontWeight: 500 }}>
            ID de entrada · {tier?.name || "General"}
          </div>
          <div
            style={{
              marginTop: "2px",
              fontSize: "15.5px",
              fontWeight: 800,
              color: "#0F172A",
              letterSpacing: "0.06em",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {shortCode}
          </div>
        </div>
      </motion.div>

      {/* BOTONES CIRCULARES INFERIORES */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          marginTop: "20px",
          flexShrink: 0,
          display: "flex",
          justifyContent: "center",
          alignItems: "flex-start",
          gap: "32px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
          <button
            type="button"
            style={circleBtnStyle(activeDrawer === "map")}
            onClick={() => setActiveDrawer(activeDrawer === "map" ? null : "map")}
            aria-label="Cómo llegar"
          >
            <MapPin size={19} />
          </button>
          <span style={{ fontSize: "12px", color: "#CBD5E1" }}>Cómo llegar</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
          <button
            type="button"
            style={circleBtnStyle(activeDrawer === "resale")}
            onClick={() => setActiveDrawer(activeDrawer === "resale" ? null : "resale")}
            aria-label="Revender"
          >
            <RefreshCw size={18} />
          </button>
          <span style={{ fontSize: "12px", color: "#CBD5E1" }}>Revender</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
          <button
            type="button"
            style={circleBtnStyle(activeDrawer === "more")}
            onClick={() => setActiveDrawer(activeDrawer === "more" ? null : "more")}
            aria-label="Más opciones"
          >
            <MoreHorizontal size={19} />
          </button>
          <span style={{ fontSize: "12px", color: "#CBD5E1" }}>Más opciones</span>
        </div>
      </div>

      {/* PANEL DESPLEGABLE LIMPIO SEGÚN ACCIÓN SELECCIONADA */}
      <AnimatePresence mode="wait">
        {activeDrawer === "map" && ev && (
          <motion.div
            key="drawer-map"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
            style={{ width: "100%", maxWidth: "460px", marginTop: "10px" }}
          >
            <VenueMapCard
              venue={ev.venue}
              eventName={ev.name}
              gateLabel={seat.puerta}
              sectorLabel={seat.sector}
              compact
            />
          </motion.div>
        )}

        {activeDrawer === "resale" && (
          <motion.div
            key="drawer-resale"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
            style={{
              width: "100%",
              maxWidth: "386px",
              marginTop: "18px",
              padding: "16px",
              borderRadius: "14px",
              background: "#0F1218",
              border: "1px solid #23252A",
            }}
          >
            {!isOwner ? (
              <div style={{ fontSize: "13px", color: "#94A3B8" }}>
                Solo el titular actual puede gestionar la reventa de esta entrada.
              </div>
            ) : ticket.isUsed || ticket.refunded || isCancelled || isFrozen ? (
              <div style={{ fontSize: "13px", color: "#94A3B8" }}>
                Esta entrada ya no admite reventa.
              </div>
            ) : ticket.isForSale ? (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <div style={{ fontSize: "13px", color: "#CBD5E1" }}>
                  En venta por <strong>{formatEURShort(ticket.resalePriceEUR)}</strong>
                </div>
                <button
                  type="button"
                  className="ed-btn-danger"
                  disabled={loading}
                  onClick={() => onCancelResale && onCancelResale(ticket.id)}
                >
                  Retirar
                </button>
              </div>
            ) : (
              <div style={{ display: "grid", gap: "10px" }}>
                <div style={{ fontSize: "13px", fontWeight: 700, color: "#FFFFFF" }}>
                  Poner entrada en reventa oficial
                </div>
                <div style={{ fontSize: "12px", color: "#94A3B8" }}>
                  Precio máximo permitido (+{ev?.maxMarkupPercentage || 10}%):{" "}
                  <strong style={{ color: "#E2E8F0" }}>
                    {formatEURShort(tier?.maxResaleEUR || ticket.originalPriceEUR)}
                  </strong>
                </div>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    className="ed-input"
                    value={resaleInput}
                    onChange={(e) => setResaleInput(e.target.value)}
                    placeholder={tier?.maxResaleEUR || "49.50"}
                  />
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      onListResale && onListResale(ticket.id, resaleInput || tier?.maxResaleEUR)
                    }
                    style={{
                      padding: "0 18px",
                      borderRadius: "999px",
                      border: "none",
                      background: "#FFFFFF",
                      color: "#09090B",
                      fontWeight: 700,
                      fontSize: "13px",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Publicar
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {activeDrawer === "more" && (
          <motion.div
            key="drawer-more"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: EDITORIAL_EASE }}
            style={{
              width: "100%",
              maxWidth: "386px",
              marginTop: "18px",
              padding: "12px",
              borderRadius: "14px",
              background: "#0F1218",
              border: "1px solid #23252A",
              display: "grid",
              gap: "8px",
            }}
          >
            {isOwner && !ticket.isUsed && !ticket.refunded && !isCancelled && (
              <button
                type="button"
                className="ed-btn-primary"
                disabled={loading}
                onClick={() => onSignAntiCopyPass && onSignAntiCopyPass(ticket)}
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
              >
                <ShieldCheck size={15} />
                {passValid ? `Renovar código de puerta (${passRemaining}s)` : "Activar código anticopias (60 s)"}
              </button>
            )}

            <button
              type="button"
              className="ed-btn-ghost"
              onClick={handleShare}
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
            >
              <Share2 size={14} />
              Compartir detalles de la entrada
            </button>

            {isCancelled && !ticket.refunded && isOwner && (
              <button
                type="button"
                className="ed-btn-danger"
                disabled={loading}
                onClick={() => onClaimRefund && onClaimRefund(ticket)}
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
              >
                <Undo2 size={14} />
                Solicitar reembolso ({formatEURShort(ticket.originalPriceEUR)})
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
