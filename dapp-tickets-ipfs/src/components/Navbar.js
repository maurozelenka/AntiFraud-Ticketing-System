import React from "react";
import { shortAddr } from "../utils/formatters";

export default function Navbar({ tab, setTab, ticketCount, connected, account, onConnectWallet }) {
  const isLightHeader = tab !== "inicio";

  return (
    <header
      className={`navbar ${tab === "inicio" ? "navbar--bento" : ""} ${isLightHeader ? "navbar--light" : "navbar--dark"}`}
    >
      <div className="navbar-inner">
        <button
          type="button"
          className="brand"
          style={{ background: "transparent", border: "none", cursor: "pointer", padding: 0 }}
          onClick={() => setTab("inicio")}
        >
          <svg
            className="brand-ticket-svg"
            width="46"
            height="34"
            viewBox="0 0 48 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <g transform="rotate(-14 24 18)">
              <path
                d="M7 7.5C7 5.84315 8.34315 4.5 10 4.5H38C39.6569 4.5 41 5.84315 41 7.5V13.2C39.1 13.7 37.7 15.4 37.7 17.5C37.7 19.6 39.1 21.3 41 21.8V28.5C41 30.1569 39.6569 31.5 38 31.5H10C8.34315 31.5 7 30.1569 7 28.5V21.8C8.9 21.3 10.3 19.6 10.3 17.5C10.3 15.4 8.9 13.7 7 13.2V7.5Z"
                stroke="#0065ff"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <path
                d="M17.5 18.2L22 22.5L30.8 13.5"
                stroke="currentColor"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>
          <span>
            Fair<span className="brand-pass">Pass</span>
          </span>
        </button>

        <nav className="nav-links">
          <button
            className={`nav-link ${tab === "inicio" ? "active" : ""}`}
            onClick={() => setTab("inicio")}
          >
            Inicio
          </button>
          <button
            className={`nav-link ${tab === "evento" ? "active" : ""}`}
            onClick={() => setTab("evento")}
          >
            Evento
          </button>
          <button
            className={`nav-link ${tab === "comprar" ? "active" : ""}`}
            onClick={() => setTab("comprar")}
          >
            Taquilla
          </button>
          <button
            className={`nav-link ${tab === "mercado" ? "active" : ""}`}
            onClick={() => setTab("mercado")}
          >
            Mercado ({ticketCount})
          </button>
          <button
            className={`nav-link ${tab === "puerta" ? "active" : ""}`}
            onClick={() => setTab("puerta")}
          >
            Control Puerta
          </button>
        </nav>

        <div className="nav-wallet">
          <button className="btn-nav-outline" onClick={onConnectWallet}>
            {connected ? shortAddr(account) : "Conectar"}
          </button>
          <button className="btn-nav-blue" onClick={() => setTab("comprar")}>
            Entradas
          </button>
        </div>
      </div>
    </header>
  );
}
