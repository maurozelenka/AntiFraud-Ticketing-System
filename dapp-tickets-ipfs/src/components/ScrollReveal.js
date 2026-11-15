import React, { useEffect, useRef, useState } from "react";

export function Reveal({ children, delay = 0, className = "" }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -40px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`apple-reveal ${visible ? "is-visible" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

export function ScrollTextReveal({ segments }) {
  const containerRef = useRef(null);
  const [progress, setProgress] = useState(0.15);

  useEffect(() => {
    let rafId = null;

    const updateProgress = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      
      const start = vh * 0.85;
      const end = vh * 0.25;
      const raw = (start - rect.top) / (start - end + rect.height * 0.35);
      const clamped = Math.max(0.08, Math.min(1, raw));
      setProgress(clamped);
    };

    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  
  const words = [];
  segments.forEach((seg) => {
    seg.text.split(" ").forEach((w) => {
      if (w) words.push({ word: w, accent: Boolean(seg.accent) });
    });
  });

  const total = words.length || 1;

  return (
    <p ref={containerRef} className="apple-scrub-text">
      {words.map((item, idx) => {
        const threshold = idx / total;
        const windowSize = 0.14;
        const wordProgress = Math.max(0, Math.min(1, (progress - threshold + windowSize) / windowSize));
        const opacity = 0.16 + wordProgress * 0.84;

        return (
          <span
            key={idx}
            className={`apple-scrub-word ${item.accent ? "is-accent" : ""}`}
            style={{ opacity }}
          >
            {item.word}{" "}
          </span>
        );
      })}
    </p>
  );
}
