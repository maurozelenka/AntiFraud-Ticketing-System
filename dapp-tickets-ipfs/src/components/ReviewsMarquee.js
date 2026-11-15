import React from "react";

const COL_LEFT = [
  {
    quote:
      "Compré dos entradas para el derbi en Riazor en segundos. El resguardo quedó guardado en IPFS y al llegar a la puerta el QR funcionó a la primera.",
    name: "Lucía Fernández",
    role: "Abonada · A Coruña",
    initials: "LF",
    color: "#e11d48",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "Por fin una taquilla donde no ves entradas al triple de precio cinco minutos después de agotarse. El tope del +10% da mucha tranquilidad.",
    name: "Mateo Vázquez",
    role: "Asistente · O Son do Camiño",
    initials: "MV",
    color: "#2563eb",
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
    color: "#7c3aed",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "Me encanta que puedas ver exactamente tu fila, butaca y puerta antes de entrar al estadio, y comprobar el cartel oficial directo en IPFS.",
    name: "Breixo Martínez",
    role: "Peña Celtista · Vigo",
    initials: "BM",
    color: "#0284c7",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "Muy fácil de usar con MetaMask en Sepolia. Todo está claro desde el principio y el proceso de compra no tiene comisiones ocultas.",
    name: "Noa Iglesias",
    role: "Estudiante · UDC",
    initials: "NI",
    color: "#d97706",
    source: "Ver reseña verificada",
  },
];

const COL_RIGHT = [
  {
    quote:
      "Para festivales grandes como Monte do Gozo es un alivio tener el abono vinculado a tu cartera y olvidarte de reventas fraudulentas.",
    name: "Diego Seoane",
    role: "Productor técnico · Santiago",
    initials: "DS",
    color: "#be123c",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "El lector de control de puerta bloquea al segundo cualquier intento de usar una entrada duplicada. Rápido, transparente y fiable.",
    name: "Paula Castro",
    role: "Coordinadora de accesos · A Coruña",
    initials: "PC",
    color: "#4f46e5",
    source: "Ver reseña verificada",
  },
  {
    quote:
      "Conseguí entrada de reventa para Balaídos pagando solo un 10% más sobre taquilla. Así da gusto ir al fútbol.",
    name: "Iago López",
    role: "Aficionado · Vigo",
    initials: "IL",
    color: "#0d9488",
    source: "Ver reseña verificada",
  },
];

function ReviewCard({ item, onNavigateTab }) {
  return (
    <article className="rev-item">
      <p className="rev-quote">“{item.quote}”</p>
      <div className="rev-author">
        <div className="rev-avatar" style={{ background: item.color }}>
          {item.initials}
        </div>
        <div>
          <div className="rev-name">{item.name}</div>
          <div className="rev-role">{item.role}</div>
        </div>
      </div>
      <button type="button" className="rev-link" onClick={() => onNavigateTab("evento")}>
        {item.source} <span aria-hidden="true">↗</span>
      </button>
    </article>
  );
}

export default function ReviewsMarquee({ onNavigateTab }) {
  return (
    <div className="reviews-section">
      <div className="reviews-header">
        <span className="pill-tag">OPINIONES</span>
        <h2>¿Qué opinan quienes usan FairPass?</h2>
      </div>

      <div className="reviews-columns">
        {}
        <div className="rev-col">
          <div className="rev-track rev-track--up">
            {[...COL_LEFT, ...COL_LEFT].map((item, idx) => (
              <ReviewCard key={`l-${idx}`} item={item} onNavigateTab={onNavigateTab} />
            ))}
          </div>
        </div>

        {}
        <div className="rev-col">
          <div className="rev-track rev-track--down">
            {[...COL_CENTER, ...COL_CENTER].map((item, idx) => (
              <ReviewCard key={`c-${idx}`} item={item} onNavigateTab={onNavigateTab} />
            ))}
          </div>
        </div>

        {}
        <div className="rev-col">
          <div className="rev-track rev-track--up">
            {[...COL_RIGHT, ...COL_RIGHT].map((item, idx) => (
              <ReviewCard key={`r-${idx}`} item={item} onNavigateTab={onNavigateTab} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
