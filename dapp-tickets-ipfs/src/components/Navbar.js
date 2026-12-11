import React from "react";
import { shortAddr } from "../utils/formatters";

export default function Navbar({
  tab,
  setTab,
  account,
  roleLabel,
  activeRole,
  onOpenAuth,
  onOpenRegister,
  onLogout,
}) {
  const publicLinks = [
    { id: "producto", label: "Producto" },
    { id: "como-funciona", label: "Cómo funciona" },
    { id: "seguridad", label: "Seguridad" },
    { id: "empresas", label: "Empresas" },
  ];

  const roleNavItems =
    activeRole === "organizer"
      ? [
          { key: "empresa", label: "Organizadores" },
          { key: "puerta", label: "Puerta" },
          { key: "comprar", label: "Eventos" },
        ]
      : activeRole === "validator"
      ? [
          { key: "puerta", label: "Puerta" },
          { key: "comprar", label: "Eventos" },
        ]
      : [
          { key: "comprar", label: "Eventos" },
          { key: "mis-entradas", label: "Mis Entradas" },
        ];

  function handlePublicScroll(sectionId) {
    if (tab !== "inicio") {
      setTab("inicio");
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
      }, 120);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: "smooth" });
    }
  }

  return (
    <header className="kashy-nav">
      <div className="kashy-nav-inner">
        <button
          type="button"
          className="kashy-nav-brand"
          onClick={() => setTab("inicio")}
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

        <nav className="kashy-nav-center">
          {account
            ? roleNavItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`kashy-nav-link ${tab === item.key ? "active" : ""}`}
                  onClick={() => setTab(item.key)}
                >
                  {item.label}
                </button>
              ))
            : publicLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="kashy-nav-link"
                  onClick={() => handlePublicScroll(item.id)}
                >
                  {item.label}
                </button>
              ))}
        </nav>

        <div className="kashy-nav-right">
          {account ? (
            <>
              <button type="button" className="kashy-nav-link" onClick={onLogout}>
                Cerrar sesión
              </button>
              <button
                type="button"
                className="kashy-nav-cta"
                onClick={onOpenAuth}
                title={shortAddr(account)}
              >
                {roleLabel}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="kashy-nav-link" onClick={onOpenAuth}>
                Iniciar sesión
              </button>
              <button
                type="button"
                className="kashy-nav-cta"
                onClick={onOpenRegister || onOpenAuth}
              >
                Registrarse
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
