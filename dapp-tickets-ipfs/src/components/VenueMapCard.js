import React from "react";
import { ExternalLink, MapPin } from "lucide-react";
import { getVenueLocationInfo } from "../utils/formatters";

export default function VenueMapCard({
  venue,
  eventName,
  gateLabel = "",
  sectorLabel = "",
  compact = false,
}) {
  const info = getVenueLocationInfo(venue, eventName);
  const encodedQuery = encodeURIComponent(info.query);
  const embedUrl = `https://maps.google.com/maps?q=${encodedQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodedQuery}`;

  return (
    <div
      style={{
        marginTop: compact ? "14px" : "0",
        paddingTop: compact ? "14px" : "22px",
        borderTop: "1px solid rgba(255,255,255,0.08)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "14px",
        }}
      >
        <div>
          <div
            style={{
              fontSize: "14.5px",
              fontWeight: 700,
              color: "#F8FAFC",
              display: "flex",
              alignItems: "center",
              gap: "7px",
            }}
          >
            <MapPin size={15} style={{ color: "#94A3B8" }} />
            {info.title}
          </div>
          <div style={{ fontSize: "12.5px", color: "#8A8F98", marginTop: "3px" }}>
            {info.address}
            {gateLabel ? ` · Acceso por ${gateLabel}${sectorLabel ? ` (${sectorLabel})` : ""}` : ""}
          </div>
        </div>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          style={{
            color: "#CBD5E1",
            fontSize: "12.5px",
            fontWeight: 500,
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
          }}
        >
          Cómo llegar en Google Maps
          <ExternalLink size={12} />
        </a>
      </div>

      <div
        style={{
          borderRadius: "12px",
          overflow: "hidden",
          border: "1px solid rgba(255,255,255,0.08)",
          background: "#111318",
        }}
      >
        <iframe
          title={`Mapa de Google Maps de ${info.title}`}
          src={embedUrl}
          height={compact ? 185 : 225}
          style={{
            width: "100%",
            border: 0,
            display: "block",
            background: "#111318",
          }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  );
}
