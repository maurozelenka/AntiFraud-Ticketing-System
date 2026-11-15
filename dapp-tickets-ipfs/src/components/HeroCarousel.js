import React, { useEffect, useState } from "react";

const FEATURED_STORIES = [
  {
    badge: "BENÉFICO",
    ago: "Evento exclusivo",
    headline: "Concierto Benéfico MUniCS 2026 en el Edificio de Área Científica",
    img: "/assets/banners/area_cientifica.jpg",
    tab: "comprar",
  },
  {
    badge: "CIUDAD SEDE",
    ago: "A Coruña · Galicia",
    headline: "A Coruña acoge la edición 2026 del evento benéfico MUniCS",
    img: "/assets/banners/torre_hercules.jpg",
    tab: "evento",
  },
  {
    badge: "MERCADO JUSTO",
    ago: "Límite máx. +10 %",
    headline: "Reventa protegida por contrato inteligente para evitar la especulación",
    img: "/assets/banners/maria_pita.jpg",
    tab: "mercado",
  },
  {
    badge: "CONTROL PUERTA",
    ago: "Acceso con código QR",
    headline: "Validación única en blockchain que impide copias y capturas falsas",
    img: "/assets/banners/area_cientifica.jpg",
    tab: "puerta",
  },
];

function getCountdown() {
  const target = new Date("2026-12-12T21:00:00").getTime();
  const diff = Math.max(0, target - Date.now());
  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / (1000 * 60)) % 60);
  const s = Math.floor((diff / 1000) % 60);
  const pad = (n) => String(n).padStart(2, "0");
  return { d: pad(d), h: pad(h), m: pad(m), s: pad(s) };
}

export default function HeroCarousel({ eventInfo, posterJson, onNavigateTab }) {
  const [pairIdx, setPairIdx] = useState(0);
  const [countdown, setCountdown] = useState(getCountdown);

  useEffect(() => {
    const id = setInterval(() => setCountdown(getCountdown()), 1000);
    return () => clearInterval(id);
  }, []);

  const leftStory = FEATURED_STORIES[pairIdx % FEATURED_STORIES.length];
  const rightStory = FEATURED_STORIES[(pairIdx + 1) % FEATURED_STORIES.length];

  const prevPair = (e) => {
    e.stopPropagation();
    setPairIdx((i) => (i - 1 + FEATURED_STORIES.length) % FEATURED_STORIES.length);
  };

  const nextPair = (e) => {
    e.stopPropagation();
    setPairIdx((i) => (i + 1) % FEATURED_STORIES.length);
  };

  return (
    <section className="bento-hero">
      <div className="bento-grid">
        {}
        <div
          className="bento-story"
          role="button"
          tabIndex={0}
          onClick={() => onNavigateTab(leftStory.tab)}
          onKeyDown={(e) => e.key === "Enter" && onNavigateTab(leftStory.tab)}
        >
          <div className="bento-indicators">
            {FEATURED_STORIES.map((_, idx) => (
              <span
                key={idx}
                className={`bento-dot ${idx === pairIdx % FEATURED_STORIES.length ? "active" : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setPairIdx(idx);
                }}
              />
            ))}
          </div>
          <img key={`left-img-${leftStory.headline}`} src={leftStory.img} alt={leftStory.headline} className="bento-fade-in" />
          <div className="bento-story-overlay" />
          <div key={`left-txt-${leftStory.headline}`} className="bento-story-bottom bento-fade-up">
            <span className="bento-blue-pill">{leftStory.badge}</span>
            <h2>{leftStory.headline}</h2>
          </div>
        </div>

        {}
        <div
          className="bento-story"
          role="button"
          tabIndex={0}
          onClick={() => onNavigateTab(rightStory.tab)}
          onKeyDown={(e) => e.key === "Enter" && onNavigateTab(rightStory.tab)}
        >
          <img key={`right-img-${rightStory.headline}`} src={rightStory.img} alt={rightStory.headline} className="bento-fade-in" />
          <div className="bento-story-overlay" />
          <div key={`right-txt-${rightStory.headline}`} className="bento-story-bottom bento-story-bottom--with-nav bento-fade-up">
            <div>
              <span className="bento-blue-pill">{rightStory.badge}</span>
              <h2>{rightStory.headline}</h2>
            </div>
          </div>
          <div className="bento-arrows">
            <button type="button" aria-label="Anterior" onClick={prevPair}>
              ←
            </button>
            <button type="button" aria-label="Siguiente" onClick={nextPair}>
              →
            </button>
          </div>
        </div>

        {}
        <div className="bento-right-col">
          <div className="bento-countdown-box">
            <svg
              className="bento-countdown-svg"
              viewBox="0 0 1024 731"
              preserveAspectRatio="xMidYMax slice"
              role="img"
              aria-label="Próximo evento: Concierto Benéfico MUniCS 2026"
            >
              <image href="/assets/banners/countdown_card.jpg" width="1024" height="731" />
              <text x="169" y="564" textAnchor="middle" className="bento-svg-digit">
                {countdown.d}
              </text>
              <text x="403" y="564" textAnchor="middle" className="bento-svg-digit">
                {countdown.h}
              </text>
              <text x="632" y="564" textAnchor="middle" className="bento-svg-digit">
                {countdown.m}
              </text>
              <text x="863" y="564" textAnchor="middle" className="bento-svg-digit">
                {countdown.s}
              </text>
            </svg>
          </div>

          <button type="button" className="bento-ticket-box" onClick={() => onNavigateTab("comprar")}>
            <img
              src="/assets/banners/ticket_card.jpg"
              alt="Consigue ya tu entrada - 100 % oficial y verificable"
              className="bento-ticket-img"
            />
          </button>
        </div>
      </div>
    </section>
  );
}
