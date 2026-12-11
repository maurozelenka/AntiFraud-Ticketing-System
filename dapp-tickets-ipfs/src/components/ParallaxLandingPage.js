import React, { useEffect, useRef, useState } from "react";
import "./ParallaxLandingPage.css";

const T1 = [0.14, 0.20];
const T2 = [0.36, 0.42];
const T3 = [0.58, 0.64];
const T4 = [0.80, 0.86];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

export default function ParallaxLandingPage({
  events = [],
  account,
  roleLabel,
  onNavigateTab,
  onSelectEvent,
  onOpenAuth,
  embedded = false,
  children,
}) {
  const [ready, setReady] = useState(false);
  const rootRef = useRef(null);
  const spacerRef = useRef(null);
  const stageRef = useRef(null);
  const dialogRef = useRef(null);
  const headerRef = useRef(null);

  const sceneRefs = useRef({});
  const layerRefs = useRef({});
  const beatRefs = useRef({});

  const setSceneRef = (k) => (el) => {
    sceneRefs.current[k] = el;
  };
  const setLayerRef = (k) => (el) => {
    layerRefs.current[k] = el;
  };
  const setBeatRef = (k) => (el) => {
    beatRefs.current[k] = el;
  };

  useEffect(() => {
    if (!embedded) {
      window.scrollTo(0, 0);
    }

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const isReduced = () => reducedMotionQuery.matches;

    let targetMouseX = 0;
    let targetMouseY = 0;
    let mouseX = 0;
    let mouseY = 0;
    let currentP = 0;
    let rafId = 0;
    let mounted = true;

    const handlePointerMove = (e) => {
      targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    if (isFinePointer) {
      window.addEventListener("pointermove", handlePointerMove);
    }

    function setSceneState(sceneEl, visible, zIndex, clipPath = "none") {
      if (!sceneEl) return;
      sceneEl.style.visibility = visible ? "visible" : "hidden";
      sceneEl.style.zIndex = String(zIndex);
      sceneEl.style.clipPath = clipPath;
    }

    function setBeat(el, opacity, yOffset = 0) {
      if (!el) return;
      const active = opacity > 0.02;
      el.style.opacity = opacity.toFixed(4);
      el.style.visibility = active ? "visible" : "hidden";
      el.classList.toggle("is-active", active);
      const isCentered =
        el.classList.contains("px-copy-beat--center-low") ||
        el.classList.contains("px-copy-beat--finale");
      const baseTx = isCentered && window.innerWidth > 768 ? "-50%" : "0px";
      el.style.transform = `translate3d(${baseTx}, ${yOffset.toFixed(1)}px, 0)`;
    }

    function renderAt(pRaw) {
      const p = clamp01(pRaw);
      const reduced = isReduced();
      const mx = reduced ? 0 : mouseX;
      const my = reduced ? 0 : mouseY;
      const L = layerRefs.current;
      const S = sceneRefs.current;
      const B = beatRefs.current;

      if (headerRef.current) {
        const showHeader = p > 0.032;
        headerRef.current.classList.toggle("is-visible", showHeader);
        headerRef.current.inert = !showHeader;
      }

      [L.w1, L.w2, L.w3, L.w4L, L.w4R].forEach((w) => {
        if (!w) return;
        w.style.visibility = "hidden";
        w.style.transform = "none";
      });

      const t4Mid = (T4[0] + T4[1]) * 0.5;
      const s1Vis = p < T1[1];
      const s2Vis = p >= T1[0] && p < T2[1];
      const s3Vis = p >= T2[0] && p < T3[1];
      const s4Vis = p >= T3[0] && p < t4Mid;
      const s5Vis = p >= t4Mid;

      let s2Clip = "none";
      if (p >= T1[0] && p < T1[1] && L.w1) {
        const t = (p - T1[0]) / (T1[1] - T1[0]);
        const pillarTx = lerp(88, -88, t);
        L.w1.style.visibility = "visible";
        L.w1.style.transform = `translate3d(${pillarTx.toFixed(2)}%, 0, 0)`;
        const revealLeft = Math.max(0, Math.min(100, 50 + pillarTx));
        s2Clip = `inset(0 0 0 ${revealLeft.toFixed(2)}%)`;
      }

      let s3Clip = "none";
      if (p >= T2[0] && p < T2[1] && L.w2) {
        const t = (p - T2[0]) / (T2[1] - T2[0]);
        const pillarTx = lerp(88, -88, t);
        L.w2.style.visibility = "visible";
        L.w2.style.transform = `translate3d(${pillarTx.toFixed(2)}%, 0, 0)`;
        const revealLeft = Math.max(0, Math.min(100, 50 + pillarTx));
        s3Clip = `inset(0 0 0 ${revealLeft.toFixed(2)}%)`;
      }

      let s4Clip = "none";
      if (p >= T3[0] && p < T3[1] && L.w3) {
        const t = (p - T3[0]) / (T3[1] - T3[0]);
        const beamTy = lerp(88, -88, t);
        L.w3.style.visibility = "visible";
        L.w3.style.transform = `translate3d(0, ${beamTy.toFixed(2)}%, 0)`;
        const revealTop = Math.max(0, Math.min(100, 50 + beamTy));
        s4Clip = `inset(${revealTop.toFixed(2)}% 0 0 0)`;
      }

      if (p >= T4[0] && p <= T4[1] && L.w4L && L.w4R) {
        const t = (p - T4[0]) / (T4[1] - T4[0]);
        let doorOffset;
        if (t <= 0.45) {
          doorOffset = lerp(54, 0, smoothstep(0, 0.45, t));
        } else if (t <= 0.55) {
          doorOffset = 0;
        } else {
          doorOffset = lerp(0, 54, smoothstep(0.55, 1, t));
        }
        L.w4L.style.visibility = "visible";
        L.w4R.style.visibility = "visible";
        L.w4L.style.transform = `translate3d(${(-doorOffset).toFixed(2)}%, 0, 0)`;
        L.w4R.style.transform = `translate3d(${doorOffset.toFixed(2)}%, 0, 0)`;
      }

      setSceneState(S[1], s1Vis, 10, "none");
      setSceneState(S[2], s2Vis, 12, s2Clip);
      setSceneState(S[3], s3Vis, 14, s3Clip);
      setSceneState(S[4], s4Vis, 16, s4Clip);
      setSceneState(S[5], s5Vis, 18, "none");

      const k = reduced ? 0 : 1;

      if (s1Vis && L.s1Scene && L.s1Title && L.s1Mid && L.s1Near) {
        const local = clamp01(p / T1[1]);
        L.s1Scene.style.transform = `scale(${(1.04 + local * 0.08 * k).toFixed(4)}) translate3d(${(mx * -10).toFixed(1)}px, ${(my * -7 - local * 18 * k).toFixed(1)}px, 0)`;
        const titleFade = 1 - smoothstep(0.015, 0.06, p);
        L.s1Title.style.opacity = titleFade.toFixed(4);
        L.s1Title.style.visibility = titleFade > 0.01 ? "visible" : "hidden";
        L.s1Title.style.transform = `translate3d(${(mx * -18).toFixed(1)}px, ${(my * -12 - local * 70 * k).toFixed(1)}px, 0) scale(${(1 + local * 0.14 * k).toFixed(4)})`;
        L.s1Mid.style.transform = `scale(${(1.02 + local * 0.14 * k).toFixed(4)}) translate3d(${(mx * 16).toFixed(1)}px, ${(my * 10 + local * 42 * k).toFixed(1)}px, 0)`;
        L.s1Near.style.transform = `scale(${(1.0 + local * 0.24 * k).toFixed(4)}) translate3d(${(mx * 26).toFixed(1)}px, ${(my * 16).toFixed(1)}px, 0)`;
      }

      if (s2Vis && L.s2Scene && L.s2Mid && L.s2Near) {
        const local = clamp01((p - T1[0]) / (T2[1] - T1[0]));
        L.s2Scene.style.transform = `scale(${(1.06 + local * 0.06 * k).toFixed(4)}) translate3d(${(mx * -10 - local * 22 * k).toFixed(1)}px, ${(my * -7).toFixed(1)}px, 0)`;
        L.s2Mid.style.transform = `scale(${(1.02 + local * 0.09 * k).toFixed(4)}) translate3d(${(mx * 16 + local * 38 * k).toFixed(1)}px, ${(my * 10 + local * 22 * k).toFixed(1)}px, 0)`;
        L.s2Near.style.transform = `scale(${(1.0 + local * 0.14 * k).toFixed(4)}) translate3d(${(mx * 28 + local * 64 * k).toFixed(1)}px, ${(my * 14).toFixed(1)}px, 0)`;
      }

      if (s3Vis && L.s3Scene && L.s3Mid && L.s3Near) {
        const local = clamp01((p - T2[0]) / (T3[1] - T2[0]));
        L.s3Scene.style.transform = `scale(${(1.06 + local * 0.06 * k).toFixed(4)}) translate3d(${(mx * -10 - local * 18 * k).toFixed(1)}px, ${(my * -7 - local * 12 * k).toFixed(1)}px, 0)`;
        L.s3Mid.style.transform = `scale(${(1.02 + local * 0.1 * k).toFixed(4)}) translate3d(${(mx * 16 + local * 36 * k).toFixed(1)}px, ${(my * 10 + local * 24 * k).toFixed(1)}px, 0)`;
        L.s3Near.style.transform = `scale(${(1.0 + local * 0.16 * k).toFixed(4)}) translate3d(${(mx * 26 + local * 58 * k).toFixed(1)}px, ${(my * 14 - local * 18 * k).toFixed(1)}px, 0)`;
      }

      if (s4Vis && L.s4Scene && L.s4Mid && L.s4Near) {
        const local = clamp01((p - T3[0]) / (T4[1] - T3[0]));
        L.s4Scene.style.transform = `scale(${(1.05 + local * 0.07 * k).toFixed(4)}) translate3d(${(mx * -10).toFixed(1)}px, ${(my * -8 - local * 22 * k).toFixed(1)}px, 0)`;
        L.s4Mid.style.transform = `scale(${(1.02 + local * 0.1 * k).toFixed(4)}) translate3d(${(mx * 18 + local * 34 * k).toFixed(1)}px, ${(my * 12 + local * 28 * k).toFixed(1)}px, 0)`;
        L.s4Near.style.transform = `scale(${(1.0 + local * 0.14 * k).toFixed(4)}) translate3d(${(mx * 28 + local * 52 * k).toFixed(1)}px, ${(my * 16).toFixed(1)}px, 0)`;
      }

      if (s5Vis && L.s5Scene && L.s5Mid && L.s5Near) {
        const local = clamp01((p - t4Mid) / (1 - t4Mid));
        L.s5Scene.style.transform = `scale(${(1.08 - local * 0.05 * k).toFixed(4)}) translate3d(${(mx * -9).toFixed(1)}px, ${(my * -7).toFixed(1)}px, 0)`;
        L.s5Mid.style.transform = `scale(${(1.04 - local * 0.03 * k).toFixed(4)}) translate3d(${(mx * 15).toFixed(1)}px, ${(my * 10 + (1 - local) * 28 * k).toFixed(1)}px, 0)`;
        L.s5Near.style.transform = `scale(${(1.06 - local * 0.05 * k).toFixed(4)}) translate3d(${(mx * 24).toFixed(1)}px, ${(my * 12).toFixed(1)}px, 0)`;
      }

      const b1Op = smoothstep(0.04, 0.06, p) * (1 - smoothstep(0.115, 0.138, p));
      const b2Op = smoothstep(0.205, 0.225, p) * (1 - smoothstep(0.335, 0.358, p));
      const b3Op = smoothstep(0.425, 0.445, p) * (1 - smoothstep(0.555, 0.578, p));
      const b4Op = smoothstep(0.645, 0.665, p) * (1 - smoothstep(0.775, 0.798, p));
      const b5Op = smoothstep(0.865, 0.89, p);

      const dy = reduced ? 0 : 16;
      setBeat(B[1], b1Op, (1 - b1Op) * dy);
      setBeat(B[2], b2Op, (1 - b2Op) * dy);
      setBeat(B[3], b3Op, (1 - b3Op) * dy);
      setBeat(B[4], b4Op, (1 - b4Op) * dy);
      setBeat(B[5], b5Op, (1 - b5Op) * dy);
    }

    function getScrollMetrics() {
      if (!spacerRef.current) return { p: 0, stageOpacity: 0 };
      const rect = spacerRef.current.getBoundingClientRect();
      const vh = Math.max(1, window.innerHeight);
      const trackLen = Math.max(1, rect.height - vh);
      if (embedded) {
        const p = clamp01(-rect.top / trackLen);
        const fadeBand = vh * 0.48;
        const enterOp = rect.top <= 0 ? 1 : clamp01(1 - rect.top / fadeBand);
        const exitOp = rect.bottom >= vh ? 1 : clamp01(rect.bottom / fadeBand);
        return { p, stageOpacity: Math.min(enterOp, exitOp) };
      }
      const rawP = window.scrollY / trackLen;
      const pastRatio = Math.max(0, (window.scrollY - trackLen) / Math.max(1, vh * 0.65));
      return { p: clamp01(rawP), stageOpacity: 1 - clamp01(pastRatio) };
    }

    function tick() {
      if (!mounted) return;
      const { p: targetP, stageOpacity } = getScrollMetrics();
      if (isReduced()) {
        currentP = targetP;
        mouseX = 0;
        mouseY = 0;
      } else {
        currentP += (targetP - currentP) * 0.16;
        mouseX += (targetMouseX - mouseX) * 0.08;
        mouseY += (targetMouseY - mouseY) * 0.08;
      }
      if (stageRef.current) {
        stageRef.current.style.opacity = stageOpacity.toFixed(4);
        stageRef.current.style.visibility = stageOpacity > 0.01 ? "visible" : "hidden";
        stageRef.current.style.pointerEvents = stageOpacity > 0.5 ? "auto" : "none";
      }
      if (stageOpacity > 0.01) {
        renderAt(currentP);
      }
      rafId = requestAnimationFrame(tick);
    }

    const waitImage = (img) =>
      new Promise((resolve) => {
        if (!img || (img.complete && img.naturalWidth > 0)) {
          resolve();
          return;
        }
        const done = () => resolve();
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", done, { once: true });
        setTimeout(done, 3500);
      });

    const L0 = layerRefs.current;
    Promise.all([
      waitImage(L0.s1Scene),
      waitImage(L0.s1Mid),
      waitImage(L0.s1Near),
      document.fonts ? document.fonts.ready : Promise.resolve(),
    ]).then(() => {
      if (!mounted) return;
      renderAt(0);
      setReady(true);
      rafId = requestAnimationFrame(tick);

      // Warm-decode remaining 4K textures asynchronously
      setTimeout(() => {
        if (!mounted || !rootRef.current) return;
        rootRef.current.querySelectorAll("img").forEach((img) => {
          if (typeof img.decode === "function") img.decode().catch(() => {});
        });
      }, 250);
    });

    return () => {
      mounted = false;
      cancelAnimationFrame(rafId);
      if (isFinePointer) {
        window.removeEventListener("pointermove", handlePointerMove);
      }
    };
  }, [embedded]);

  function openLineup() {
    if (dialogRef.current && typeof dialogRef.current.showModal === "function") {
      dialogRef.current.showModal();
    }
  }

  function closeLineup() {
    if (dialogRef.current && dialogRef.current.open) {
      dialogRef.current.close();
    }
  }

  function handleChooseEvent(eventId) {
    closeLineup();
    window.scrollTo(0, 0);
    if (onSelectEvent) onSelectEvent(eventId);
  }

  function handleEnterApp() {
    closeLineup();
    window.scrollTo(0, 0);
    if (onNavigateTab) onNavigateTab("comprar");
  }

  return (
    <div className="px-root" ref={rootRef}>
      {!embedded && (
        <div className={`px-loader ${ready ? "is-ready" : ""}`} aria-hidden="true">
          <div className="px-loader-mark">FAIRPASS</div>
        </div>
      )}

      {/* Minimal bar-free corner header (only in standalone mode; embedded uses main Navbar) */}
      {!embedded && (
        <header ref={headerRef} className="px-corner-header">
          <button
            type="button"
            className="px-brand-wordmark"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            FairPass
          </button>

          <div className="px-header-actions">
            <button
              type="button"
              className="px-btn-outline px-hide-mobile"
              onClick={openLineup}
            >
              Cartelera 2027
            </button>
            <button
              type="button"
              className="px-btn-outline px-hide-mobile"
              onClick={onOpenAuth}
            >
              {account ? roleLabel || "Tu cuenta" : "Iniciar sesión"}
            </button>
            <button type="button" className="px-btn-solid" onClick={handleEnterApp}>
              Entrar en la app
            </button>
          </div>
        </header>
      )}

      {/* Fixed 16:9 multi-plane 2.5D parallax stage */}
      <main ref={stageRef} className="px-stage" aria-label="Historia visual de FairPass">
        <div className="px-stage-canvas">
          {/* SCENE 1: OPENING COVER */}
          <section className="px-scene" ref={setSceneRef(1)}>
            <img
              className="px-layer px-z-scene"
              ref={setLayerRef("s1Scene")}
              src="/assets/parallax/s1-scene-3840.webp"
              alt="Concierto nocturno con haces de luz azul"
            />
            <div className="px-cover-title-layer" ref={setLayerRef("s1Title")}>
              <h1 className="px-cover-wordmark">FAIRPASS</h1>
            </div>
            <img
              className="px-layer px-z-mid"
              ref={setLayerRef("s1Mid")}
              src="/assets/parallax/s1-mid-3840.webp"
              alt=""
              aria-hidden="true"
            />
            <img
              className="px-layer px-z-near"
              ref={setLayerRef("s1Near")}
              src="/assets/parallax/s1-near-3840.webp"
              alt=""
              aria-hidden="true"
            />
          </section>

          {/* SCENE 2: ESTADIO BALAÍDOS */}
          <section className="px-scene" ref={setSceneRef(2)}>
            <img
              className="px-layer px-z-scene"
              ref={setLayerRef("s2Scene")}
              src="/assets/parallax/s2-scene-3840.webp"
              alt="Estadio iluminado de noche antes del derbi"
            />
            <img
              className="px-layer px-z-mid"
              ref={setLayerRef("s2Mid")}
              src="/assets/parallax/s2-mid-3840.webp"
              alt=""
              aria-hidden="true"
            />
            <img
              className="px-layer px-z-near"
              ref={setLayerRef("s2Near")}
              src="/assets/parallax/s2-near-3840.webp"
              alt=""
              aria-hidden="true"
            />
          </section>

          {/* SCENE 3: MONTE DO GOZO */}
          <section className="px-scene" ref={setSceneRef(3)}>
            <img
              className="px-layer px-z-scene"
              ref={setLayerRef("s3Scene")}
              src="/assets/parallax/s3-scene-3840.webp"
              alt="Festival al aire libre al atardecer en Monte do Gozo"
            />
            <img
              className="px-layer px-z-mid"
              ref={setLayerRef("s3Mid")}
              src="/assets/parallax/s3-mid-3840.webp"
              alt=""
              aria-hidden="true"
            />
            <img
              className="px-layer px-z-near"
              ref={setLayerRef("s3Near")}
              src="/assets/parallax/s3-near-3840.webp"
              alt=""
              aria-hidden="true"
            />
          </section>

          {/* SCENE 4: ACCESO EN PUERTA */}
          <section className="px-scene" ref={setSceneRef(4)}>
            <img
              className="px-layer px-z-scene"
              ref={setLayerRef("s4Scene")}
              src="/assets/parallax/s4-scene-3840.webp"
              alt="Acceso con tornos iluminados en recinto moderno"
            />
            <img
              className="px-layer px-z-mid"
              ref={setLayerRef("s4Mid")}
              src="/assets/parallax/s4-mid-3840.webp"
              alt=""
              aria-hidden="true"
            />
            <img
              className="px-layer px-z-near"
              ref={setLayerRef("s4Near")}
              src="/assets/parallax/s4-near-3840.webp"
              alt=""
              aria-hidden="true"
            />
          </section>

          {/* SCENE 5: PALACIO DE LA ÓPERA */}
          <section className="px-scene" ref={setSceneRef(5)}>
            <img
              className="px-layer px-z-scene"
              ref={setLayerRef("s5Scene")}
              src="/assets/parallax/s5-scene-3840.webp"
              alt="Interior del Palacio de la Ópera en A Coruña"
            />
            <img
              className="px-layer px-z-mid"
              ref={setLayerRef("s5Mid")}
              src="/assets/parallax/s5-mid-3840.webp"
              alt=""
              aria-hidden="true"
            />
            <img
              className="px-layer px-z-near"
              ref={setLayerRef("s5Near")}
              src="/assets/parallax/s5-near-3840.webp"
              alt=""
              aria-hidden="true"
            />
          </section>

          {/* ONE-WAY TRANSITION WIPES */}
          <img
            className="px-wipe-layer"
            ref={setLayerRef("w1")}
            src="/assets/parallax/w1-pillar-3840.webp"
            alt=""
            aria-hidden="true"
          />
          <img
            className="px-wipe-layer"
            ref={setLayerRef("w2")}
            src="/assets/parallax/w2-pillar-3840.webp"
            alt=""
            aria-hidden="true"
          />
          <img
            className="px-wipe-layer"
            ref={setLayerRef("w3")}
            src="/assets/parallax/w3-beam-3840.webp"
            alt=""
            aria-hidden="true"
          />
          <img
            className="px-wipe-layer"
            ref={setLayerRef("w4L")}
            src="/assets/parallax/w4-door-left-3840.webp"
            alt=""
            aria-hidden="true"
          />
          <img
            className="px-wipe-layer"
            ref={setLayerRef("w4R")}
            src="/assets/parallax/w4-door-right-3840.webp"
            alt=""
            aria-hidden="true"
          />
        </div>

        {/* STORY COPY BEATS */}
        <div className="px-copy-layer">
          <article className="px-copy-beat px-copy-beat--center-low" ref={setBeatRef(1)}>
            <h2 className="px-beat-headline">Compra, vende y entra sin estafas.</h2>
            <p className="px-beat-body">
              Entradas verificadas para conciertos, festivales y fútbol en Galicia con precio oficial garantizado.
            </p>
          </article>

          <article className="px-copy-beat px-copy-beat--left" ref={setBeatRef(2)}>
            <h2 className="px-beat-headline">Elige tu asiento real sin sorpresas.</h2>
            <p className="px-beat-body">
              Ves cada grada y cada butaca antes de pagar, sin recargos ocultos ni comisiones sorpresa al final.
            </p>
          </article>

          <article className="px-copy-beat px-copy-beat--left" ref={setBeatRef(3)}>
            <h2 className="px-beat-headline">Reventa justa, con tope oficial.</h2>
            <p className="px-beat-body">
              Si al final no puedes ir, pon tu entrada a la venta en segundos. Nadie puede revender por encima del límite fijado por el evento.
            </p>
          </article>

          <article className="px-copy-beat px-copy-beat--left" ref={setBeatRef(4)}>
            <h2 className="px-beat-headline">Entra en menos de un segundo.</h2>
            <p className="px-beat-body">
              Tu pase se renueva cada minuto en tu móvil para frenar capturas de pantalla y duplicados en el torno.
            </p>
          </article>

          <article className="px-copy-beat px-copy-beat--finale" ref={setBeatRef(5)}>
            <h2 className="px-beat-headline">Vive el directo como siempre debió ser.</h2>
            <p className="px-beat-body">
              Conciertos, festivales y partidos en Galicia sin colas fantasma ni especulación.
            </p>
            <div className="px-finale-actions">
              <button
                type="button"
                className="px-btn-solid px-btn-lg"
                onClick={handleEnterApp}
              >
                Explorar eventos
              </button>
              <button
                type="button"
                className="px-btn-outline px-btn-lg"
                onClick={openLineup}
              >
                Ver cartelera 2027
              </button>
            </div>
          </article>
        </div>
      </main>

      <div ref={spacerRef} className="px-scroll-spacer" aria-hidden="true" />

      {children && <div className="px-after-story">{children}</div>}

      {/* Native dialog modal: Live Cartelera 2027 connected directly to App events */}
      <dialog
        ref={dialogRef}
        className="px-dialog"
        onClick={(e) => {
          if (e.target === dialogRef.current) closeLineup();
        }}
      >
        <div className="px-dialog-head">
          <h3>Cartelera FairPass 2027</h3>
          <button type="button" className="px-dialog-close" onClick={closeLineup}>
            Cerrar
          </button>
        </div>
        <p className="px-dialog-lead">
          Elige un evento para abrir directamente su plano de butacas y comprar tu entrada oficial.
        </p>
        <ul className="px-lineup-list">
          {events.map((ev) => (
            <li key={ev.id}>
              <button
                type="button"
                className="px-lineup-btn"
                onClick={() => handleChooseEvent(ev.id)}
              >
                <div>
                  <strong>{ev.name}</strong>
                  <span>{ev.venue}</span>
                </div>
                <span className="px-lineup-date">{ev.date}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="px-dialog-foot">
          <button type="button" className="px-btn-solid" onClick={handleEnterApp}>
            Ver todos los eventos
          </button>
        </div>
      </dialog>
    </div>
  );
}
