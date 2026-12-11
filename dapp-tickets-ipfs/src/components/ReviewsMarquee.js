import React from "react";

const COL_LEFT = [
  {
    quote:
      "Compré dos entradas para el derbi en Riazor en segundos. El resguardo quedó guardado en IPFS y al llegar a la puerta el QR funcionó a la primera.",
    name: "Lucía Fernández",
    role: "Abonada · A Coruña",
    initials: "LF",
    color: "#1D4ED8",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "Por fin una taquilla donde no ves entradas al triple de precio cinco minutos después de agotarse. El tope del +10% da mucha tranquilidad.",
    name: "Mateo Vázquez",
    role: "Asistente · O Son do Camiño",
    initials: "MV",
    color: "#2563EB",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "Tuve un imprevisto y no pude ir al concierto en el Palacio de la Ópera. Puse mi entrada en el mercado y recibí el pago en ETH al instante.",
    name: "Carmen Rodríguez",
    role: "Músico · A Coruña",
    initials: "CR",
    color: "#059669",
    source: "Ver reseña verificada",
  },
];

const COL_CENTER = [
  {
    quote:
      "Como organizador, saber que nadie puede falsificar capturas de pantalla ni especular con el aforo nos ahorra decenas de incidencias en puerta.",
    name: "Xoán Piñeiro",
    role: "Promotor cultural · Vigo",
    initials: "XP",
    color: "#0284C7",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "Me encanta que puedas ver exactamente tu fila, butaca y puerta antes de entrar al estadio, y comprobar el cartel oficial directo en IPFS.",
    name: "Breixo Martínez",
    role: "Peña Celtista · Vigo",
    initials: "BM",
    color: "#0369A1",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "Muy fácil de usar con MetaMask en Sepolia. Todo está claro desde el principio y el proceso de compra no tiene comisiones ocultas.",
    name: "Noa Iglesias",
    role: "Estudiante · UDC",
    initials: "NI",
    color: "#0F766E",
    source: "Ver reseña verificada",
  },
];

const COL_RIGHT = [
  {
    quote:
      "Para festivales grandes como Monte do Gozo es un alivio tener el abono vinculado a tu cartera y olvidarte de reventas fraudulentas.",
    name: "Carlos Seoane",
    role: "Productor técnico · Santiago",
    initials: "DS",
    color: "#1E40AF",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "El lector de control de puerta bloquea al segundo cualquier intento de usar una entrada duplicada. Rápido, transparente y fiable.",
    name: "Marta Castro",
    role: "Coordinadora de accesos · A Coruña",
    initials: "PC",
    color: "#0D9488",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "Conseguí entrada de reventa para Balaídos pagando solo un 10% más sobre taquilla. Así da gusto ir al fútbol.",
    name: "Iago López",
    role: "Aficionado · Vigo",
    initials: "IL",
    color: "#1D4ED8",
    source: "Ver reseña verificada",
  },
];

function ReviewCard({ item, onNavigateTab }) {
  return (
    <article className="fp-rev-card">
      <p className="fp-rev-quote">“{item.quote}”</p>
      <div className="fp-rev-author">
        <div className="fp-rev-avatar" style={{ background: item.color }}>
          {item.initials}
        </div>
        <div>
          <div className="fp-rev-name">{item.name}</div>
          <div className="fp-rev-role">{item.role}</div>
        </div>
      </div>
      <button
        type="button"
        className="fp-rev-link"
        onClick={() => onNavigateTab("comprar")}
      >
        <span>{item.source}</span>
        <span aria-hidden="true">↗</span>
      </button>
    </article>
  );
}

export default function ReviewsMarquee({ onNavigateTab }) {
  return (
    <section id="opiniones" className="fp-reviews-sec">
      <div className="fp-container">
        <div className="fp-center-head">
          <h2 className="fp-sec-h2">¿Qué opinan de FairPass nuestros usuarios?</h2>
        </div>

        <div className="fp-reviews-viewport">
          <div className="fp-rev-col">
            <div className="fp-rev-track fp-rev-track--up">
              {[...COL_LEFT, ...COL_LEFT].map((item, idx) => (
                <ReviewCard key={`l-${idx}`} item={item} onNavigateTab={onNavigateTab} />
              ))}
            </div>
          </div>

          <div className="fp-rev-col">
            <div className="fp-rev-track fp-rev-track--down">
              {[...COL_CENTER, ...COL_CENTER].map((item, idx) => (
                <ReviewCard key={`c-${idx}`} item={item} onNavigateTab={onNavigateTab} />
              ))}
            </div>
          </div>

          <div className="fp-rev-col">
            <div className="fp-rev-track fp-rev-track--up-slow">
              {[...COL_RIGHT, ...COL_RIGHT].map((item, idx) => (
                <ReviewCard key={`r-${idx}`} item={item} onNavigateTab={onNavigateTab} />
              ))}
            </div>
          </div>
        </div>

        <div className="fp-reviews-trust">
          <div className="fp-reviews-stars" aria-label="Valoración 4.9 de 5 estrellas">
            {[0, 1, 2, 3, 4].map((idx) => (
              <svg key={idx} width="16" height="16" viewBox="0 0 24 24" fill="#FBBF24" aria-hidden="true">
                <path d="M12 2.5l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.4l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.5z" />
              </svg>
            ))}
            <span className="fp-reviews-score">4.9 / 5</span>
          </div>
          <span className="fp-reviews-trust-sep" aria-hidden="true" />
          <span className="fp-reviews-trust-label">Reseñas verificadas · FairPass</span>
        </div>
      </div>
    </section>
  );
}
