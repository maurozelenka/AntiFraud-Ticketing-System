import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Coins,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import { DEMO_ACCOUNTS_INFO } from "../services/demoStoreService";
import { formatEURShort, shortAddr } from "../utils/formatters";
import { EDITORIAL_EASE } from "./MotionPrimitives";

const ROLE_TEXT = {
  organizer: "Organizador de eventos",
  validator: "Personal de puerta",
  buyer: "Asistente",
};

export default function AuthModal({
  open,
  initialView = "login",
  onClose,
  mode,
  setMode,
  addressesV3,
  onSaveAddressesV3,
  account,
  balanceEUR,
  authSession,
  activeRole,
  roleLabel,
  onLoginEmail,
  onRegisterEmail,
  onSelectDemoAccount,
  onConnectMetaMask,
  onLogout,
  onFaucet,
  onResetDemo,
  loading,
}) {
  const [view, setView] = useState("login");
  const [showDemoList, setShowDemoList] = useState(false);
  const [showNetwork, setShowNetwork] = useState(false);

  // Login con correo
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [formError, setFormError] = useState("");

  // Registro con correo
  const [regRole, setRegRole] = useState("buyer");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPass, setShowRegPass] = useState(false);
  const [companyDesc, setCompanyDesc] = useState("");

  // Configuración avanzada Sepolia
  const [v3AddrInput, setV3AddrInput] = useState(addressesV3?.ticketsV3 || "");
  const [eurAddrInput, setEurAddrInput] = useState(addressesV3?.mockEur || "");
  const [fwdAddrInput, setFwdAddrInput] = useState(addressesV3?.forwarder || "");

  useEffect(() => {
    if (open) {
      setFormError("");
      if (account && initialView !== "register" && initialView !== "switch") {
        setView("account");
      } else {
        setView(initialView === "register" ? "register" : "login");
      }
    }
  }, [open, initialView, account]);

  async function handleSubmitLogin(e) {
    e.preventDefault();
    setFormError("");
    try {
      await onLoginEmail({ email: loginEmail, password: loginPassword });
      setLoginPassword("");
    } catch (err) {
      setFormError(err.message || "No se pudo iniciar sesión.");
    }
  }

  async function handleSubmitRegister(e) {
    e.preventDefault();
    setFormError("");
    try {
      await onRegisterEmail({
        name: regName,
        email: regEmail,
        password: regPassword,
        role: regRole,
        companyDesc,
      });
      setRegPassword("");
    } catch (err) {
      setFormError(err.message || "No se pudo crear la cuenta.");
    }
  }

  async function handleMetaMaskClick() {
    setFormError("");
    try {
      await onConnectMetaMask();
    } catch (err) {
      setFormError(err?.message || "No se pudo conectar con MetaMask.");
    }
  }

  const displayName = authSession?.name || roleLabel || "Tu cuenta";
  const roleBadge = ROLE_TEXT[activeRole] || "Asistente";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="lin-login-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
        >
          <motion.div
            className="lin-login-box"
            style={{
              maxWidth: "410px",
              maxHeight: "92vh",
              overflowY: "auto",
              padding: "24px 20px",
              background: "#0B0D11",
              border: "1px solid #23252A",
              borderRadius: "16px",
              boxShadow: "0 28px 80px rgba(0, 0, 0, 0.72)",
            }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Logo FairPass */}
            <div style={{ display: "flex", justifyContent: "center", marginBottom: "14px" }}>
              <svg width="34" height="26" viewBox="0 0 48 36" fill="none" aria-hidden="true">
                <g transform="rotate(-14 24 18)">
                  <path
                    d="M7 7.5C7 5.84315 8.34315 4.5 10 4.5H38C39.6569 4.5 41 5.84315 41 7.5V13.2C39.1 13.7 37.7 15.4 37.7 17.5C37.7 19.6 39.1 21.3 41 21.8V28.5C41 30.1569 39.6569 31.5 38 31.5H10C8.34315 31.5 7 30.1569 7 28.5V21.8C8.9 21.3 10.3 19.6 10.3 17.5C10.3 15.4 8.9 13.7 7 13.2V7.5Z"
                    stroke="#F7F8F8"
                    strokeWidth="3.2"
                  />
                  <path
                    d="M17.5 18.2L22 22.5L30.8 13.5"
                    stroke="#93C5FD"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              </svg>
            </div>

            {/* VISTA CUENTA ACTIVA */}
            {view === "account" && account ? (
              <div style={{ textAlign: "left" }}>
                <h2 className="lin-login-title" style={{ textAlign: "center", marginBottom: "16px" }}>
                  Tu cuenta FairPass
                </h2>

                <div
                  style={{
                    padding: "14px",
                    borderRadius: "12px",
                    background: "#11141B",
                    border: "1px solid #23252A",
                    marginBottom: "14px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                    <div style={{ fontWeight: 700, color: "#fff", fontSize: "15.5px", display: "flex", alignItems: "center", gap: "8px" }}>
                      <User size={16} style={{ color: "#93C5FD" }} />
                      {displayName}
                    </div>
                    <span className="ed-tag ed-tag--sale">{roleBadge}</span>
                  </div>

                  {authSession?.email && (
                    <div style={{ fontSize: "12.5px", color: "#94A3B8", marginTop: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                      <Mail size={13} />
                      {authSession.email}
                    </div>
                  )}

                  <div style={{ fontSize: "11.5px", color: "#64748B", marginTop: "4px" }}>
                    Identificador digital: <code>{shortAddr(account)}</code>
                  </div>
                </div>

                <div className="lin-login-stack">
                  <button
                    type="button"
                    className="lin-login-btn-dark"
                    onClick={() => setView("login")}
                  >
                    Cambiar de cuenta o entrar con otro usuario
                  </button>
                  <button
                    type="button"
                    className="lin-login-btn-dark"
                    style={{ color: "#fca5a5", borderColor: "rgba(239, 68, 68, 0.35)" }}
                    onClick={onLogout}
                  >
                    <LogOut size={14} style={{ marginRight: "6px", verticalAlign: "-2px" }} />
                    Cerrar sesión
                  </button>
                </div>
              </div>
            ) : view === "login" ? (
              <>
                <h2 className="lin-login-title" style={{ marginBottom: "6px" }}>
                  Iniciar sesión
                </h2>
                <p style={{ margin: "0 0 18px", fontSize: "12.5px", color: "#8A8F98" }}>
                  Entra con tu correo y contraseña o conecta tu cartera.
                </p>

                {formError && (
                  <div
                    style={{
                      marginBottom: "12px",
                      padding: "9px 12px",
                      borderRadius: "8px",
                      background: "rgba(239, 68, 68, 0.14)",
                      border: "1px solid rgba(239, 68, 68, 0.35)",
                      color: "#fca5a5",
                      fontSize: "12.5px",
                      textAlign: "left",
                    }}
                  >
                    {formError}
                  </div>
                )}

                <form className="lin-login-stack" onSubmit={handleSubmitLogin} style={{ textAlign: "left" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", color: "#CBD5E1", marginBottom: "5px" }}>
                      Correo electrónico
                    </label>
                    <input
                      type="email"
                      className="ed-input"
                      placeholder="tu@correo.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", color: "#CBD5E1", marginBottom: "5px" }}>
                      Contraseña
                    </label>
                    <div style={{ position: "relative" }}>
                      <input
                        type={showLoginPass ? "text" : "password"}
                        className="ed-input"
                        style={{ paddingRight: "36px" }}
                        placeholder="Tu contraseña"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPass((v) => !v)}
                        aria-label="Mostrar u ocultar contraseña"
                        style={{
                          position: "absolute",
                          right: "8px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "none",
                          border: "none",
                          color: "#8A8F98",
                          cursor: "pointer",
                          padding: "4px",
                        }}
                      >
                        {showLoginPass ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="lin-login-btn-primary"
                    style={{ marginTop: "4px" }}
                    disabled={loading}
                  >
                    {loading ? "Entrando..." : "Entrar en mi cuenta"}
                  </button>
                </form>

                <div className="lin-login-divider" style={{ margin: "14px 0" }}>
                  <span>o</span>
                </div>

                <div className="lin-login-stack">
                  <button
                    type="button"
                    className="lin-login-btn-dark"
                    disabled={loading}
                    onClick={handleMetaMaskClick}
                    style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
                  >
                    <Wallet size={15} />
                    {loading ? "Conectando con MetaMask..." : "Conectar con MetaMask"}
                  </button>
                </div>

                <div className="lin-login-sub" style={{ marginTop: "14px" }}>
                  <span>¿Primera vez en FairPass? </span>
                  <button
                    type="button"
                    className="lin-login-textbtn"
                    style={{ color: "#93C5FD", fontWeight: 600 }}
                    onClick={() => {
                      setFormError("");
                      setView("register");
                    }}
                  >
                    Crear cuenta gratis
                  </button>
                </div>

                {/* Cuentas de demostración rápida opcionales */}
                {mode === "demo" && (
                  <div style={{ marginTop: "14px", borderTop: "1px solid #1E2025", paddingTop: "12px" }}>
                    <button
                      type="button"
                      className="lin-login-textbtn"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        color: "#CBD5E1",
                        textDecoration: "none",
                      }}
                      onClick={() => setShowDemoList((s) => !s)}
                    >
                      Cuentas rápidas de demostración
                      <ChevronDown
                        size={14}
                        style={{
                          transform: showDemoList ? "rotate(180deg)" : "rotate(0deg)",
                          transition: "transform 0.2s",
                        }}
                      />
                    </button>

                    <AnimatePresence>
                      {showDemoList && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          style={{ overflow: "hidden", marginTop: "10px", display: "grid", gap: "6px", textAlign: "left" }}
                        >
                          {DEMO_ACCOUNTS_INFO.map((acc) => {
                            const isCurrent =
                              account && account.toLowerCase() === acc.address.toLowerCase();
                            return (
                              <button
                                key={acc.key}
                                type="button"
                                className={`lin-login-btn-dark ${isCurrent ? "current" : ""}`}
                                style={{
                                  height: "auto",
                                  padding: "9px 12px",
                                  textAlign: "left",
                                  display: "flex",
                                  flexDirection: "column",
                                  alignItems: "flex-start",
                                  gap: "2px",
                                }}
                                onClick={() => onSelectDemoAccount(acc)}
                              >
                                <span style={{ fontWeight: 600, fontSize: "12.5px", color: "#F8FAFC" }}>
                                  {acc.name} · <span style={{ color: "#93C5FD" }}>{acc.label}</span>
                                </span>
                                <span style={{ fontSize: "11px", color: "#8A8F98" }}>
                                  {acc.subtitle}
                                </span>
                              </button>
                            );
                          })}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 className="lin-login-title" style={{ marginBottom: "6px" }}>
                  Crear cuenta
                </h2>
                <p style={{ margin: "0 0 14px", fontSize: "12.5px", color: "#8A8F98" }}>
                  Tu cuenta incluye 500,00 € de prueba y pase digital seguro.
                </p>

                <div className="ed-filter-bar" style={{ marginBottom: "14px", justifyContent: "center" }}>
                  {[
                    ["buyer", "Asistente"],
                    ["organizer", "Organizador"],
                    ["validator", "Personal puerta"],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`ed-filter-btn ${regRole === key ? "active" : ""}`}
                      onClick={() => setRegRole(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {formError && (
                  <div
                    style={{
                      marginBottom: "12px",
                      padding: "9px 12px",
                      borderRadius: "8px",
                      background: "rgba(239, 68, 68, 0.14)",
                      border: "1px solid rgba(239, 68, 68, 0.35)",
                      color: "#fca5a5",
                      fontSize: "12.5px",
                      textAlign: "left",
                    }}
                  >
                    {formError}
                  </div>
                )}

                <form className="lin-login-stack" onSubmit={handleSubmitRegister} style={{ textAlign: "left" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", color: "#CBD5E1", marginBottom: "5px" }}>
                      {regRole === "organizer" ? "Nombre de la empresa o promotora" : "Nombre completo"}
                    </label>
                    <input
                      type="text"
                      className="ed-input"
                      placeholder={regRole === "organizer" ? "Ej. Eventos Coruña S.L." : "Tu nombre y apellidos"}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      required
                    />
                  </div>

                  {regRole === "organizer" && (
                    <div>
                      <label style={{ display: "block", fontSize: "12px", color: "#CBD5E1", marginBottom: "5px" }}>
                        Descripción breve (opcional)
                      </label>
                      <input
                        type="text"
                        className="ed-input"
                        placeholder="Conciertos y festivales en Galicia"
                        value={companyDesc}
                        onChange={(e) => setCompanyDesc(e.target.value)}
                      />
                    </div>
                  )}

                  <div>
                    <label style={{ display: "block", fontSize: "12px", color: "#CBD5E1", marginBottom: "5px" }}>
                      Correo electrónico
                    </label>
                    <input
                      type="email"
                      className="ed-input"
                      placeholder="tu@correo.com"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", color: "#CBD5E1", marginBottom: "5px" }}>
                      Contraseña (mín. 6 caracteres)
                    </label>
                    <div style={{ position: "relative" }}>
                      <input
                        type={showRegPass ? "text" : "password"}
                        className="ed-input"
                        style={{ paddingRight: "36px" }}
                        placeholder="Crea una contraseña segura"
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPass((v) => !v)}
                        aria-label="Mostrar u ocultar contraseña"
                        style={{
                          position: "absolute",
                          right: "8px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          background: "none",
                          border: "none",
                          color: "#8A8F98",
                          cursor: "pointer",
                          padding: "4px",
                        }}
                      >
                        {showRegPass ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <div style={{ fontSize: "11.5px", color: "#94A3B8", display: "flex", alignItems: "center", gap: "6px" }}>
                    <ShieldCheck size={13} style={{ color: "#60A5FA", flexShrink: 0 }} />
                    Tu cuenta queda guardada localmente con contraseña y clave privada cifrada.
                  </div>

                  <button
                    type="submit"
                    className="lin-login-btn-primary"
                    style={{ marginTop: "4px" }}
                    disabled={loading}
                  >
                    {loading ? "Creando cuenta..." : "Crear cuenta y entrar"}
                  </button>
                </form>

                <div className="lin-login-sub" style={{ marginTop: "12px" }}>
                  <span>¿Ya tienes cuenta? </span>
                  <button
                    type="button"
                    className="lin-login-textbtn"
                    style={{ color: "#F7F8F8" }}
                    onClick={() => {
                      setFormError("");
                      setView("login");
                    }}
                  >
                    Iniciar sesión
                  </button>
                </div>
              </>
            )}

            {/* Opciones avanzadas de red / demo */}
            <div className="lin-login-sub" style={{ marginTop: "12px" }}>
              <button
                type="button"
                className="lin-login-textbtn"
                onClick={() => setShowNetwork((s) => !s)}
              >
                {showNetwork
                  ? "Ocultar opciones avanzadas"
                  : `Opciones avanzadas (${mode === "demo" ? "Modo Demo" : "Red Sepolia"})`}
              </button>
            </div>

            <AnimatePresence>
              {showNetwork && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  style={{ overflow: "hidden", textAlign: "left", marginTop: "12px" }}
                >
                  <div style={{ borderTop: "1px solid #23252A", paddingTop: "12px", display: "grid", gap: "10px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div className="ed-filter-bar">
                        <button
                          type="button"
                          className={`ed-filter-btn ${mode === "demo" ? "active" : ""}`}
                          onClick={() => setMode("demo")}
                        >
                          Modo Prueba Local
                        </button>
                        <button
                          type="button"
                          className={`ed-filter-btn ${mode === "sepolia" ? "active" : ""}`}
                          onClick={() => setMode("sepolia")}
                        >
                          Red Sepolia
                        </button>
                      </div>
                      <button type="button" className="lin-login-textbtn" onClick={onResetDemo}>
                        Restaurar eventos iniciales
                      </button>
                    </div>

                    {mode === "sepolia" && (
                      <div style={{ display: "grid", gap: "8px" }}>
                        <input
                          type="text"
                          className="ed-input"
                          placeholder="Contrato FairPassTicketsV3 (0x...)"
                          value={v3AddrInput}
                          onChange={(e) => setV3AddrInput(e.target.value)}
                        />
                        <input
                          type="text"
                          className="ed-input"
                          placeholder="Contrato MockEUR (0x...)"
                          value={eurAddrInput}
                          onChange={(e) => setEurAddrInput(e.target.value)}
                        />
                        <div style={{ display: "flex", gap: "8px" }}>
                          <input
                            type="text"
                            className="ed-input"
                            placeholder="Contrato Forwarder ERC-2771 (0x...)"
                            value={fwdAddrInput}
                            onChange={(e) => setFwdAddrInput(e.target.value)}
                          />
                          <button
                            type="button"
                            className="ed-btn-ghost"
                            onClick={() =>
                              onSaveAddressesV3({
                                ticketsV3: v3AddrInput,
                                mockEur: eurAddrInput,
                                forwarder: fwdAddrInput,
                              })
                            }
                          >
                            Guardar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div style={{ marginTop: "14px" }}>
              <button type="button" className="lin-login-textbtn" onClick={onClose}>
                Volver
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
