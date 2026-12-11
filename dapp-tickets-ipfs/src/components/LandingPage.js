import React, { useRef } from "react";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { Calendar, MapPin } from "lucide-react";
import { EDITORIAL_EASE } from "./MotionPrimitives";
import ReviewsMarquee from "./ReviewsMarquee";
import ParallaxLandingPage from "./ParallaxLandingPage";

function HowStepRow({ step, range, progress }) {
  const opacity = useTransform(progress, range, [0.42, 1]);
  const scale = useTransform(progress, range, [0.95, 1.06]);
  const borderColor = useTransform(progress, range, [
    "rgba(255, 255, 255, 0.16)",
    "#60A5FA",
  ]);
  const backgroundColor = useTransform(progress, range, [
    "rgba(15, 23, 42, 0.65)",
    "rgba(37, 99, 235, 0.3)",
  ]);
  const boxShadow = useTransform(progress, range, [
    "0 0 0px rgba(59, 130, 246, 0)",
    "0 0 22px rgba(96, 165, 250, 0.65), inset 0 0 10px rgba(147, 197, 253, 0.35)",
  ]);
  const numColor = useTransform(progress, range, ["#94A3B8", "#FFFFFF"]);

  return (
    <motion.div className="fp-how-step" style={{ opacity, position: "relative", zIndex: 2 }}>
      <motion.span
        className="fp-how-num"
        style={{
          scale,
          borderColor,
          backgroundColor,
          boxShadow,
          color: numColor,
        }}
      >
        {step.num}
      </motion.span>
      <div>
        <div className="fp-how-step-title">{step.title}</div>
        <div className="fp-how-step-desc">{step.desc}</div>
      </div>
    </motion.div>
  );
}

export default function LandingPage({
  events = [],
  tickets = [],
  onNavigateTab,
  onSelectEvent,
  onOpenAuth,
}) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 160, damping: 28, restDelta: 0.001 });

  // 1. Hero Parallax Depth
  const heroRef = useRef(null);
  const { scrollYProgress: heroRaw } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroProgress = useSpring(heroRaw, { stiffness: 130, damping: 24 });
  const frontPanelY = useTransform(heroProgress, [0, 1], [0, -28]);

  // 2. Scroll-lit steps in "Compra, disfruta y vende"
  const howRef = useRef(null);
  const { scrollYProgress: howRaw } = useScroll({
    target: howRef,
    offset: ["start 80%", "end 55%"],
  });
  const howProgress = useSpring(howRaw, { stiffness: 140, damping: 24 });
  const howLineScaleY = useTransform(howProgress, [0.1, 0.85], [0, 1]);

  const firstEvent = events[0] || {
    id: "1",
    name: "Concierto UDC FairPass 2027",
    venue: "Auditorio UDC · A Coruña",
    date: "20 dic 2027 · 21:00 h",
  };
  const firstTicket = tickets[0] || {
    id: "1",
    owner: "0x5CbD07FB000000000000000000000000000007FB",
    validationNonce: 0,
  };
  const heroQrValue = JSON.stringify({
    ticketId: firstTicket.id,
    evento: firstEvent.name,
    puerta: "Puerta A",
    titular: firstTicket.owner,
    nonce: firstTicket.validationNonce,
  });

  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div className="lin-root kashy-root">
      <motion.div className="lin-scroll-progress kashy-scroll-bar" style={{ scaleX }} />

      {/* 1. SPLIT HERO + CURVED LUMINOUS BEAM + 3D TITANIUM IPHONE WALLET PASS */}
      <section id="producto" ref={heroRef} className="kashy-hero fp-hero-obsidian">
        <div className="fp-hero-beam-wrap" aria-hidden="true">
          <svg
            className="fp-hero-beam-svg"
            viewBox="0 0 1440 760"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="fpBeamStroke" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#9ec2ff" stopOpacity="0" />
                <stop offset="20%" stopColor="#a7c8ff" stopOpacity="0.45" />
                <stop offset="56%" stopColor="#eef5ff" stopOpacity="0.98" />
                <stop offset="82%" stopColor="#c7ddff" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#99beff" stopOpacity="0.3" />
              </linearGradient>
              <linearGradient id="fpBeamFill" x1="50%" y1="0%" x2="50%" y2="100%">
                <stop offset="0%" stopColor="#a9cbff" stopOpacity="0.34" />
                <stop offset="28%" stopColor="#567bc4" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#050608" stopOpacity="0" />
              </linearGradient>
              <filter id="fpBeamBlurWide" x="-20%" y="-40%" width="140%" height="200%">
                <feGaussianBlur stdDeviation="24" />
              </filter>
              <filter id="fpBeamBlurTight" x="-10%" y="-20%" width="120%" height="140%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            {/* Atmospheric under-glow */}
            <path
              d="M 40 760 Q 680 520 1460 330 L 1460 760 Z"
              fill="url(#fpBeamFill)"
              filter="url(#fpBeamBlurWide)"
            />
            {/* Soft halo along arc */}
            <path
              d="M 110 770 Q 700 520 1460 330"
              fill="none"
              stroke="url(#fpBeamStroke)"
              strokeWidth="16"
              filter="url(#fpBeamBlurWide)"
              opacity="0.7"
            />
            {/* Tight luminous ribbon */}
            <path
              d="M 110 770 Q 700 520 1460 330"
              fill="none"
              stroke="url(#fpBeamStroke)"
              strokeWidth="4.5"
              filter="url(#fpBeamBlurTight)"
            />
            {/* Razor crisp white-blue core */}
            <path
              d="M 110 770 Q 700 520 1460 330"
              fill="none"
              stroke="url(#fpBeamStroke)"
              strokeWidth="1.8"
            />
          </svg>
        </div>

        <div className="kashy-hero-inner fp-hero-grid">
          {/* Left Copy & CTAs */}
          <motion.div
            className="kashy-hero-copy"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
          >
            <h1 className="kashy-h1 fp-hero-h1">
              <span style={{ whiteSpace: "nowrap" }}>Compra, vende y</span>
              <br />
              <span style={{ whiteSpace: "nowrap" }}>
                entra <span className="kashy-accent">sin estafas.</span>
              </span>
            </h1>

            <p className="kashy-sub fp-hero-sub">
              Entradas verificadas. Transacciones protegidas.
              <br />
              Más tranquilidad para todos.
            </p>

            <div className="kashy-cta-row fp-hero-actions">
              <button
                type="button"
                className="kashy-btn-lilac"
                onClick={() => onNavigateTab("comprar")}
              >
                Descubrir FairPass
              </button>
              <button
                type="button"
                className="fp-hero-textlink"
                onClick={() => scrollToSection("como-funciona")}
              >
                Cómo funciona →
              </button>
            </div>
          </motion.div>

          {/* Right 3D Angled Titanium iPhone with FairPass Wallet Ticket */}
          <div className="fp-phone-stage">
            <motion.div
              className="fp-iphone-motion"
              style={{ y: frontPanelY }}
              initial={{ opacity: 0, y: 36 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.14, ease: EDITORIAL_EASE }}
            >
              <div className="fp-iphone-3d">
                <span className="fp-iphone-antenna" aria-hidden="true" />
                <span className="fp-iphone-side-btn" aria-hidden="true" />

                <div className="fp-iphone-screen">
                  <div className="fp-iphone-statusbar">
                    <span className="fp-iphone-time">9:41</span>
                    <div className="fp-iphone-island" />
                    <div className="fp-iphone-indicators" aria-hidden="true">
                      <span className="fp-sig-bars"><i /><i /><i /><i /></span>
                      <span className="fp-wifi-icon">
                        <svg width="13" height="10" viewBox="0 0 14 10" fill="none">
                          <path d="M1 3.2C4.3 0.3 9.7 0.3 13 3.2" stroke="#F7F8F8" strokeWidth="1.4" strokeLinecap="round" />
                          <path d="M3.4 5.8C5.4 4.1 8.6 4.1 10.6 5.8" stroke="#F7F8F8" strokeWidth="1.4" strokeLinecap="round" />
                          <circle cx="7" cy="8.5" r="1.15" fill="#F7F8F8" />
                        </svg>
                      </span>
                      <span className="fp-battery"><i /></span>
                    </div>
                  </div>

                  <div className="fp-wallet-pass">
                    <div className="fp-wallet-banner">
                      <img src="/assets/banners/hero_concert_stage.jpg" alt="" className="fp-wallet-banner-img" />
                      <div className="fp-wallet-banner-scrim" />
                    </div>

                    <div className="fp-wallet-body">
                      <div className="fp-wallet-title">
                        Concierto UDC
                        <br />
                        FairPass 2027
                      </div>

                      <div className="fp-wallet-meta">
                        <div>
                          <Calendar size={13} />
                          <span>Lun, 20 Dic 2027 · 21:00 h</span>
                        </div>
                        <div>
                          <MapPin size={13} />
                          <span>{firstEvent.venue}</span>
                        </div>
                      </div>

                      <span className="fp-wallet-notch left" aria-hidden="true" />
                      <span className="fp-wallet-notch right" aria-hidden="true" />

                      <div className="fp-wallet-qr-box">
                        <QRCodeSVG value={heroQrValue} size={124} level="M" bgColor="#ffffff" fgColor="#09090b" />
                      </div>

                      <div className="fp-wallet-verified">
                        <span className="fp-verified-solid" aria-hidden="true">
                          <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                            <path
                              d="M2.2 6.3L4.8 8.9L9.8 3.4"
                              stroke="#08140C"
                              strokeWidth="2.1"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                        <span>Entrada verificada</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 1B. RECORRIDO CINEMATOGRÁFICO 4K 2.5D PARALLAX (NANO BANANA 3) */}
      <ParallaxLandingPage
        embedded
        events={events}
        onNavigateTab={onNavigateTab}
        onSelectEvent={onSelectEvent}
        onOpenAuth={onOpenAuth}
      />

      {/* 2. CÓMO FUNCIONA (SPLIT + RIGHT-LIT CONCERT BACKDROP) */}
      <section id="como-funciona" ref={howRef} className="fp-how-sec">
        <div className="fp-how-bg" aria-hidden="true">
          <img
            src="/assets/banners/hero_how_concert.jpg"
            alt=""
            className="fp-how-bg-img"
          />
          <div className="fp-how-bg-scrim" />
        </div>

        <div className="fp-container fp-how-split">
          <motion.div
            className="fp-how-left"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.48, ease: EDITORIAL_EASE }}
          >
            <h2 className="fp-how-h2">
              Compra, disfruta
              <br />
              y vende.
            </h2>
            <p className="fp-how-sub">
              Todo en una sola plataforma, de forma rápida, segura y sin complicaciones.
            </p>
          </motion.div>

          <div className="fp-how-divider" aria-hidden="true" />

          <div className="fp-how-steps" style={{ position: "relative" }}>
            {/* Hilo vertical que se ilumina al scrollear entre los círculos 1 → 2 → 3 */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                left: "21px",
                top: "24px",
                bottom: "24px",
                width: "2px",
                background: "rgba(255, 255, 255, 0.08)",
                borderRadius: "999px",
                overflow: "hidden",
                zIndex: 1,
              }}
            >
              <motion.div
                style={{
                  width: "100%",
                  height: "100%",
                  background: "linear-gradient(180deg, #93C5FD 0%, #3B82F6 100%)",
                  transformOrigin: "top",
                  scaleY: howLineScaleY,
                  boxShadow: "0 0 12px rgba(96, 165, 250, 0.7)",
                }}
              />
            </div>

            {[
              {
                num: "1",
                title: "Compra",
                desc: "Encuentra tus eventos favoritos.",
                range: [0.06, 0.28],
              },
              {
                num: "2",
                title: "Disfruta",
                desc: "Accede con una entrada verificada.",
                range: [0.34, 0.58],
              },
              {
                num: "3",
                title: "Vende o recupera",
                desc: "Vende tu entrada o recupera tu dinero.",
                range: [0.62, 0.86],
              },
            ].map((step) => (
              <HowStepRow
                key={step.num}
                step={step}
                range={step.range}
                progress={howProgress}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 4B. OPINIONES MARQUEE */}
      <ReviewsMarquee onNavigateTab={onNavigateTab} />

      {/* 5. CLOSING CTA */}
      <section id="empresas" className="fp-closing-sec">
        <svg
          className="fp-closing-wave-svg"
          viewBox="0 0 1440 420"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="fpClosingStroke" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.1" />
              <stop offset="28%" stopColor="#BFDBFE" stopOpacity="0.48" />
              <stop offset="68%" stopColor="#EFF6FF" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="fpClosingFill" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.16" />
              <stop offset="55%" stopColor="#1E3A8A" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#050608" stopOpacity="0" />
            </linearGradient>
            <filter id="fpClosingBlur" x="-15%" y="-30%" width="130%" height="160%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
          </defs>
          <path
            d="M -40 230 Q 280 390 760 280 T 1480 185 L 1480 420 L -40 420 Z"
            fill="url(#fpClosingFill)"
            filter="url(#fpClosingBlur)"
          />
          <path
            d="M -40 230 Q 280 390 760 280 T 1480 185"
            fill="none"
            stroke="url(#fpClosingStroke)"
            strokeWidth="12"
            filter="url(#fpClosingBlur)"
            opacity="0.7"
          />
          <path
            d="M -40 230 Q 280 390 760 280 T 1480 185"
            fill="none"
            stroke="url(#fpClosingStroke)"
            strokeWidth="1.6"
          />
        </svg>

        <motion.div
          className="fp-container fp-closing-inner"
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
        >
          <h2 className="fp-closing-h2">
            Tu próxima experiencia
            <br />
            comienza aquí.
          </h2>
          <p className="fp-sec-sub">Explora eventos y consigue tus entradas en segundos.</p>
          <div style={{ marginTop: "28px" }}>
            <button
              type="button"
              className="kashy-btn-lilac"
              onClick={() => onNavigateTab("comprar")}
            >
              Explorar eventos →
            </button>
          </div>
        </motion.div>
      </section>

      {/* 6. MINIMAL OBSIDIAN FOOTER */}
      <footer className="fp-min-footer">
        <div className="fp-container">
          <div className="fp-min-footer-top">
            <button
              type="button"
              className="kashy-nav-brand"
              onClick={() => scrollToSection("producto")}
            >
              <svg width="24" height="18" viewBox="0 0 48 36" fill="none" aria-hidden="true">
                <g transform="rotate(-14 24 18)">
                  <path
                    d="M7 7.5C7 5.84315 8.34315 4.5 10 4.5H38C39.6569 4.5 41 5.84315 41 7.5V13.2C39.1 13.7 37.7 15.4 37.7 17.5C37.7 19.6 39.1 21.3 41 21.8V28.5C41 30.1569 39.6569 31.5 38 31.5H10C8.34315 31.5 7 30.1569 7 28.5V21.8C8.9 21.3 10.3 19.6 10.3 17.5C10.3 15.4 8.9 13.7 7 13.2V7.5Z"
                    stroke="#F7F8F8"
                    strokeWidth="3.2"
                    strokeLinejoin="round"
                  />
                </g>
              </svg>
              <span>FairPass</span>
            </button>

            <nav className="fp-min-footer-links" aria-label="Pie de página">
              <button type="button" onClick={() => scrollToSection("producto")}>Producto</button>
              <button type="button" onClick={() => scrollToSection("como-funciona")}>Cómo funciona</button>
              <button type="button" onClick={() => scrollToSection("seguridad")}>Seguridad</button>
              <button type="button" onClick={() => scrollToSection("empresas")}>Empresas</button>
            </nav>

            <div className="fp-min-footer-social">
              <button type="button" aria-label="X" onClick={() => onNavigateTab("comprar")}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </button>
              <button type="button" aria-label="Instagram" onClick={() => onNavigateTab("comprar")}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </button>
              <button type="button" aria-label="YouTube" onClick={() => onNavigateTab("comprar")}>
                <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
                </svg>
              </button>
            </div>
          </div>

          <div className="fp-min-footer-bottom">
            <span>© 2026 FairPass. Todos los derechos reservados.</span>
            <div className="fp-min-footer-legal">
              <button type="button" onClick={onOpenAuth}>Términos</button>
              <button type="button" onClick={onOpenAuth}>Privacidad</button>
              <button type="button" onClick={() => onNavigateTab("empresa")}>Contacto</button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
