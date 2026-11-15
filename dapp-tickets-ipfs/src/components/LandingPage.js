import React from "react";

export default function LandingPage({ onNavigateTab }) {
  return (
    <section className="fp-lower-dark">
      <div className="fp-features-bar" aria-label="Entidades colaboradoras">
        <div className="fp-lower-container fp-partners-strip">
          <div className="fp-partner-slot">
            <img
              src="/assets/logos/udc.png"
              alt="Universidade da Coruña"
              className="fp-partner-img fp-partner-img--udc"
            />
          </div>

          <span className="fp-partner-sep" aria-hidden="true" />

          <div className="fp-partner-slot">
            <img
              src="/assets/logos/uvigo.png"
              alt="Universidade de Vigo"
              className="fp-partner-img fp-partner-img--uvigo"
            />
          </div>

          <span className="fp-partner-sep" aria-hidden="true" />

          <div className="fp-partner-slot">
            <img
              src="/assets/logos/munics.png"
              alt="MUniCS"
              className="fp-partner-img fp-partner-img--munics"
            />
          </div>
        </div>
      </div>

      <div className="fp-lower-container fp-events-section">
        <div className="fp-events-head">
          <h2>Evento oficial disponible</h2>
          <button
            type="button"
            className="fp-events-all-link"
            onClick={() => onNavigateTab("comprar")}
          >
            Ir a taquilla oficial <span aria-hidden="true">→</span>
          </button>
        </div>

        <div className="fp-single-event-card">
          <div className="fp-single-event-media">
            <img
              src="/assets/banners/area_cientifica.jpg"
              alt="Edificio Área Científica"
            />
            <div className="fp-single-event-media-overlay" />
            <div className="fp-single-event-media-badge">
              <span className="fp-live-dot" aria-hidden="true" />
              Taquilla activa · Sepolia
            </div>
          </div>

          <div className="fp-single-event-body">
            <div className="fp-single-event-header">
              <span className="fp-single-event-category">MUniCS 2026 · EVENTO EXCLUSIVO</span>
              <h3 className="fp-single-event-title">Concierto Benéfico MUniCS 2026</h3>
              <p className="fp-single-event-description">
                Único evento oficial en la plataforma. Tu entrada digital se registra en el contrato
                inteligente de Ethereum con metadatos y cartel verificables en la red IPFS.
              </p>
            </div>

            <div className="fp-single-event-grid-meta">
              <div className="fp-single-meta-item">
                <span className="fp-single-meta-label">Fecha y hora</span>
                <span className="fp-single-meta-value">12 dic 2026 · 21:00 h</span>
              </div>
              <div className="fp-single-meta-item">
                <span className="fp-single-meta-label">Recinto</span>
                <span className="fp-single-meta-value">Edificio de Área Científica</span>
              </div>
              <div className="fp-single-meta-item">
                <span className="fp-single-meta-label">Precio taquilla</span>
                <span className="fp-single-meta-value">0.0001 ETH</span>
              </div>
              <div className="fp-single-meta-item">
                <span className="fp-single-meta-label">Reventa regulada</span>
                <span className="fp-single-meta-value">Máximo +10 %</span>
              </div>
            </div>

            <div className="fp-single-event-actions">
              <button
                type="button"
                className="fp-btn-buy-primary"
                onClick={() => onNavigateTab("comprar")}
              >
                Comprar en taquilla oficial
                <span aria-hidden="true">→</span>
              </button>
              <button
                type="button"
                className="fp-btn-event-secondary"
                onClick={() => onNavigateTab("evento")}
              >
                Ver cartel en IPFS
              </button>
              <button
                type="button"
                className="fp-btn-event-ghost"
                onClick={() => onNavigateTab("mercado")}
              >
                Mercado secundario
              </button>
            </div>
          </div>
        </div>

        <div className="fp-organizer-banner">
          <div className="fp-organizer-bg">
            <img src="/assets/banners/torre_hercules.jpg" alt="" aria-hidden="true" />
            <div className="fp-organizer-scrim" />
          </div>

          <div className="fp-organizer-content">
            <div className="fp-organizer-copy">
              <h2>¿Organizas un evento?</h2>
              <p>
                Vende tus entradas con FairPass y ofrece una experiencia segura,
                transparente y sin fraudes.
              </p>
            </div>
            <button
              type="button"
              className="fp-organizer-cta"
              onClick={() => onNavigateTab("evento")}
            >
              Solicitar información <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
