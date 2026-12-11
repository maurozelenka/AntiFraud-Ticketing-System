import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import { AnimatePresence } from "framer-motion";
import { Toaster, toast } from "sonner";
import "./App.css";
import { getStoredV3Addresses, setStoredV3Addresses } from "./contracts/src/addresses";
import { uploadJsonToIPFS } from "./services/ipfsService";
import { uploadBufferToIPFS } from "./services/ipfsService";
import {
  clearSavedSession,
  getSavedSession,
  loginUserWithEmail,
  registerUserWithEmail,
  setSavedSession,
} from "./services/authService";
import {
  DEMO_ACCOUNTS_INFO,
  ensureUserDemoProfile,
  resetDemoState,
} from "./services/demoStoreService";
import {
  buyResaleAction,
  buyTicketAction,
  cancelEventAction,
  cancelResaleAction,
  claimRefundAction,
  connectMetaMaskWallet,
  createEventAction,
  faucetEurAction,
  fetchAccountProfileOnChain,
  fogFlushBatchAction,
  fogVerifyLocalAction,
  getMetaMaskProvider,
  listResaleAction,
  loadPlatformData,
  setEventValidatorAction,
  signGatePassAction,
  simulateEventEndedAction,
  validateGateAction,
  withdrawFundsAction,
  withdrawPendingAction,
} from "./services/platformService";
import { getMerkleProof } from "./utils/merkle";
import Navbar from "./components/Navbar";
import BuyTicketTab from "./components/BuyTicketTab";
import MarketTab from "./components/MarketTab";
import GateControlTab from "./components/GateControlTab";
import MyTicketsTab from "./components/MyTicketsTab";
import OrganizerPanelTab from "./components/OrganizerPanelTab";
import AuthModal from "./components/AuthModal";
import TicketModal from "./components/TicketModal";
import LandingPage from "./components/LandingPage";
import { PageTransition } from "./components/MotionPrimitives";

const SESSION_KEY = "fairpass_session_account";

function App() {
  const [tab, setTab] = useState("inicio");
  const [mode, setMode] = useState("demo");
  const [addressesV3, setAddressesV3] = useState(() => getStoredV3Addresses());
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialView, setAuthInitialView] = useState("login");

  const [authSession, setAuthSession] = useState(() => getSavedSession());
  const [account, setAccount] = useState(() => {
    const saved = getSavedSession();
    if (saved?.address) return saved.address;
    try {
      return window.localStorage.getItem(SESSION_KEY) || "";
    } catch {
      return "";
    }
  });
  const [loading, setLoading] = useState(false);

  const notifyOk = (msg) => toast.success(msg);
  const notifyErr = (msg) => toast.error(msg);
  const notifyInfo = (msg) => toast.info(msg);

  const [events, setEvents] = useState([]);
  const [tiers, setTiers] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [organizers, setOrganizers] = useState([]);
  const [buyers, setBuyers] = useState([]);
  const [validators, setValidators] = useState([]);
  const [balanceEUR, setBalanceEUR] = useState("0.00");
  const [pendingWithdrawalEUR, setPendingWithdrawalEUR] = useState("0.00");
  const [boughtPerEvent, setBoughtPerEvent] = useState({});
  const [fogCache, setFogCache] = useState({ validatedIds: {}, pendingBatch: [] });
  const [chainProfile, setChainProfile] = useState(null);

  const [selectedEventId, setSelectedEventId] = useState("1");
  const [selectedTierId, setSelectedTierId] = useState("1");
  const [eventFilter, setEventFilter] = useState("all");
  const [marketFilter, setMarketFilter] = useState("todas");
  const [selectedTicketModal, setSelectedTicketModal] = useState(null);

  const [resalePrices, setResalePrices] = useState({});
  const [signedPasses, setSignedPasses] = useState({});
  const [gateTicketId, setGateTicketId] = useState("1");
  const [gateTicketData, setGateTicketData] = useState(null);

  const refreshData = useCallback(async () => {
    try {
      const data = await loadPlatformData({ mode, addressesV3, account });
      setEvents(data.events);
      setTiers(data.tiers);
      setTickets(data.tickets);
      setOrganizers(data.organizers);
      setBuyers(data.buyers);
      setValidators(data.validators);
      setBalanceEUR(data.balanceEUR || "0.00");
      setPendingWithdrawalEUR(data.pendingWithdrawalEUR || "0.00");
      setBoughtPerEvent(data.boughtPerEvent || {});
      setFogCache(data.fogCache || { validatedIds: {}, pendingBatch: [] });

      if (data.events.length > 0) {
        setSelectedEventId((prev) =>
          data.events.some((e) => e.id === prev) ? prev : data.events[0].id
        );
      }
      if (mode === "sepolia" && account && addressesV3?.ticketsV3) {
        const prof = await fetchAccountProfileOnChain(account, addressesV3);
        setChainProfile(prof);
      } else {
        setChainProfile(null);
      }
    } catch (err) {
      notifyErr(`Error cargando datos (${mode}): ${err.message}`);
    }
  }, [mode, addressesV3, account]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    if (!window.ethereum) return undefined;
    const handleAccounts = (accounts) => {
      if (accounts && accounts.length > 0) {
        setAccount(accounts[0]);
      }
    };
    window.ethereum.on?.("accountsChanged", handleAccounts);
    return () => {
      window.ethereum.removeListener?.("accountsChanged", handleAccounts);
    };
  }, []);

  const profileInfo = useMemo(() => {
    if (!account) return { buyer: null, organizer: null, validator: null };
    const lower = account.toLowerCase();
    const myVal = validators.find((v) => v.validator.toLowerCase() === lower && v.active) || null;
    if (mode === "sepolia" && chainProfile) {
      return { ...chainProfile, validator: myVal };
    }
    return {
      buyer: buyers.find((b) => b.wallet.toLowerCase() === lower) || null,
      organizer: organizers.find((o) => o.wallet.toLowerCase() === lower && o.active) || null,
      validator: myVal,
    };
  }, [account, mode, chainProfile, buyers, organizers, validators]);

  const isOrganizer = Boolean(
    profileInfo.organizer?.active || authSession?.role === "organizer"
  );
  const isValidator = Boolean(
    profileInfo.validator?.active || authSession?.role === "validator"
  );
  const activeRole = isOrganizer ? "organizer" : isValidator ? "validator" : "buyer";
  const roleLabel =
    authSession?.name ||
    (isOrganizer
      ? profileInfo.organizer?.name || "Organizador"
      : isValidator
      ? "Personal puerta"
      : profileInfo.buyer?.displayName || "Mi cuenta");

  const myTickets = useMemo(() => {
    if (!account) return [];
    const lower = account.toLowerCase();
    return tickets.filter((t) => t.owner.toLowerCase() === lower);
  }, [tickets, account]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (eventFilter !== "all" && t.eventId !== eventFilter) return false;
      if (marketFilter === "reventa") return !t.isUsed && !t.refunded && t.isForSale;
      if (marketFilter === "validas") return !t.isUsed && !t.refunded && !t.isForSale;
      if (marketFilter === "usadas") return t.isUsed;
      if (marketFilter === "reembolsadas") return t.refunded;
      return true;
    });
  }, [tickets, eventFilter, marketFilter]);

  useEffect(() => {
    try {
      if (account) {
        window.localStorage.setItem(SESSION_KEY, account);
      } else {
        window.localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [account]);

  function routeToRoleHome(role) {
    if (role === "organizer") setTab("empresa");
    else if (role === "validator") setTab("puerta");
    else setTab("comprar");
  }

  useEffect(() => {
    const eth = getMetaMaskProvider();
    if (!eth || typeof eth.on !== "function") return undefined;

    const handleAccountsChanged = (accounts) => {
      if (authSession?.authMethod !== "metamask") return;
      if (!accounts || accounts.length === 0) {
        clearSavedSession();
        setAuthSession(null);
        setAccount("");
        setSignedPasses({});
        notifyInfo("Has desconectado tu cartera MetaMask.");
        return;
      }
      const nextAddr = ethers.utils.getAddress(accounts[0]);
      if (mode === "demo") {
        ensureUserDemoProfile({
          address: nextAddr,
          name: "Cartera MetaMask",
          role: "buyer",
        });
      }
      const nextSession = {
        name: "Cartera MetaMask",
        role: "buyer",
        address: nextAddr,
        authMethod: "metamask",
      };
      setSavedSession(nextSession);
      setAuthSession(nextSession);
      setAccount(nextAddr);
      setSignedPasses({});
      notifyInfo(`Cuenta de MetaMask cambiada a ${nextAddr.slice(0, 6)}...${nextAddr.slice(-4)}.`);
    };

    const handleChainChanged = () => {
      if (authSession?.authMethod === "metamask") {
        refreshData();
      }
    };

    eth.on("accountsChanged", handleAccountsChanged);
    eth.on("chainChanged", handleChainChanged);
    return () => {
      if (typeof eth.removeListener === "function") {
        eth.removeListener("accountsChanged", handleAccountsChanged);
        eth.removeListener("chainChanged", handleChainChanged);
      }
    };
  }, [authSession?.authMethod, mode, refreshData]);

  async function handleConnectMetaMask() {
    setLoading(true);
    try {
      const addr = await connectMetaMaskWallet();
      // Al conectar MetaMask real, activamos automáticamente el modo blockchain on-chain
      setMode("v3");
      const session = {
        name: "Cartera MetaMask",
        role: "buyer",
        address: addr,
        authMethod: "metamask",
      };
      setSavedSession(session);
      setAuthSession(session);
      setAccount(addr);
      setSignedPasses({});
      await refreshData();
      notifyOk("Sesión iniciada con tu cartera MetaMask.");
      setAuthModalOpen(false);
      if (tab === "inicio") setTab("comprar");
    } catch (err) {
      notifyErr(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    clearSavedSession();
    setAuthSession(null);
    setAccount("");
    setSignedPasses({});
    setAuthModalOpen(false);
    setTab("inicio");
    notifyInfo("Has cerrado sesión.");
  }

  function handleSelectDemoAccount(acc) {
    const session = {
      email: acc.email || "",
      name: acc.name,
      role: acc.role,
      address: acc.address,
      authMethod: "demo",
    };
    setSavedSession(session);
    setAuthSession(session);
    setAccount(acc.address);
    notifyInfo(`Has entrado como ${acc.name} (${acc.label}).`);
    setAuthModalOpen(false);
    if (tab === "inicio") {
      routeToRoleHome(acc.role);
    }
  }

  function handleSwitchDemoByKey(key) {
    const found = DEMO_ACCOUNTS_INFO.find((a) => a.key === key);
    if (found) {
      const session = {
        email: found.email || "",
        name: found.name,
        role: found.role,
        address: found.address,
        authMethod: "demo",
      };
      setSavedSession(session);
      setAuthSession(session);
      setAccount(found.address);
      notifyInfo(`Ahora estás usando la cuenta de ${found.name}.`);
    }
  }

  async function handleLoginEmail({ email, password }) {
    setLoading(true);
    try {
      const { user } = loginUserWithEmail({ email, password });
      ensureUserDemoProfile({
        address: user.address,
        name: user.name,
        role: user.role,
        companyDesc: user.companyDesc,
      });
      const session = {
        email: user.email,
        name: user.name,
        role: user.role,
        address: user.address,
        authMethod: "email",
      };
      setAuthSession(session);
      setAccount(user.address);
      setSignedPasses({});
      await refreshData();
      notifyOk(`¡Bienvenido/a de nuevo, ${user.name}!`);
      setAuthModalOpen(false);
      if (tab === "inicio") {
        routeToRoleHome(user.role);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterEmail({ name, email, password, role, companyDesc }) {
    setLoading(true);
    try {
      const { user } = registerUserWithEmail({
        name,
        email,
        password,
        role,
        companyDesc,
      });
      ensureUserDemoProfile({
        address: user.address,
        name: user.name,
        role: user.role,
        companyDesc: user.companyDesc,
      });
      const session = {
        email: user.email,
        name: user.name,
        role: user.role,
        address: user.address,
        authMethod: "email",
      };
      setAuthSession(session);
      setAccount(user.address);
      setSignedPasses({});
      await refreshData();
      notifyOk(`¡Cuenta creada para ${user.name}! Tienes 500,00 € de prueba.`);
      setAuthModalOpen(false);
      if (tab === "inicio") {
        routeToRoleHome(user.role);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleResetDemo() {
    resetDemoState();
    setSignedPasses({});
    setGateTicketData(null);
    refreshData();
    notifyOk("Eventos de demostración restaurados.");
  }

  function handleSaveAddressesV3(next) {
    setStoredV3Addresses(next);
    setAddressesV3((prev) => ({ ...prev, ...next }));
    notifyOk("Configuración de red guardada.");
  }

  async function handleFaucetEUR() {
    if (!account) {
      setAuthModalOpen(true);
      notifyInfo("Inicia sesión para recibir saldo de prueba.");
      return;
    }
    setLoading(true);
    try {
      await faucetEurAction({ mode, addressesV3, account });
      await refreshData();
      notifyOk("+500,00 € añadidos a tu saldo de prueba.");
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSetEventValidator(eventId, validatorAddress, label, authorized) {
    setLoading(true);
    try {
      await setEventValidatorAction({
        mode,
        addressesV3,
        account,
        eventId,
        validatorAddress,
        label,
        authorized,
      });
      await refreshData();
      notifyOk(
        authorized
          ? `${label || "Personal"} autorizado para el control de puerta del evento.`
          : "Permiso de acceso en puerta retirado."
      );
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateEvent(formData) {
    setLoading(true);
    try {
      const posterCID = await uploadJsonToIPFS(
        {
          titulo: formData.name,
          recinto: formData.venue,
          fecha: formData.date,
          descripcion: formData.description || "Evento publicado en FairPass V3.",
          posterImage: formData.bannerUrl || "",
          organizador: profileInfo.organizer?.name || account,
        },
        `poster_${Date.now()}.json`
      );
      const termsCID = await uploadBufferToIPFS(formData.termsText, `terms_${Date.now()}.txt`);
      const commemorativeCID = await uploadJsonToIPFS(
        {
          tipo: "Coleccionable Digital Soulbound (ERC-721 Post-Evento)",
          evento: formData.name,
          image: formData.bannerUrl || "",
        },
        `commemorative_${Date.now()}.json`
      );

      await createEventAction({
        mode,
        addressesV3,
        account,
        params: {
          ...formData,
          posterCID,
          termsCID,
          commemorativeCID,
        },
        tierInputs: formData.tierInputs,
      });
      await refreshData();
      notifyOk(`Evento "${formData.name}" publicado en V3 (${formData.tierInputs.length} zonas).`);
      setTab("comprar");
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleBuyOfficial(e, ev, tier, { requestedSeat = 0, attendeeCommitment }) {
    e.preventDefault();
    if (!account) {
      setAuthModalOpen(true);
      notifyInfo("Elige un perfil o conecta MetaMask para comprar.");
      return;
    }
    setLoading(true);
    try {
      const merkleProof =
        ev.presaleWhitelist && ev.presaleWhitelist.length > 0
          ? getMerkleProof(ev.presaleWhitelist, account)
          : [];
      const created = await buyTicketAction({
        mode,
        addressesV3,
        account,
        eventId: ev.id,
        tierId: tier.id,
        priceEUR: tier.priceEUR,
        requestedSeat,
        attendeeCommitment,
        merkleProof,
      });
      await refreshData();
      const seatTxt = created?.seatNumber ? ` · Asiento #${created.seatNumber}` : "";
      notifyOk(`¡Entrada comprada correctamente! ${tier.name}${seatTxt} (${tier.priceEUR} €).`);
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleListResale(ticketId, defaultMax) {
    const priceStr = resalePrices[ticketId] || defaultMax;
    setLoading(true);
    try {
      await listResaleAction({ mode, addressesV3, account, ticketId, priceEUR: priceStr });
      await refreshData();
      notifyOk(`Entrada #${ticketId} puesta en reventa por ${priceStr} €.`);
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelResale(ticketId) {
    setLoading(true);
    try {
      await cancelResaleAction({ mode, addressesV3, account, ticketId });
      await refreshData();
      notifyInfo(`Entrada #${ticketId} retirada de la reventa.`);
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleBuyResale(ticket) {
    if (!account) {
      setAuthModalOpen(true);
      return;
    }
    setLoading(true);
    try {
      const res = await buyResaleAction({
        mode,
        addressesV3,
        account,
        ticketId: ticket.id,
        newAttendeeCommitment: ethers.constants.HashZero,
        resalePriceEUR: ticket.resalePriceEUR,
      });
      await refreshData();
      notifyOk(
        res?.sellerProceedsEUR
          ? `¡Entrada #${ticket.id} comprada! Ya puedes verla en Mis Entradas.`
          : `Compra de reventa #${ticket.id} completada.`
      );
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleWithdrawPending() {
    if (!account) return;
    setLoading(true);
    try {
      const amount = await withdrawPendingAction({ mode, addressesV3, account });
      await refreshData();
      notifyOk(`Has transferido ${amount} € a tu saldo disponible.`);
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSignAntiCopyPass(ticket) {
    setLoading(true);
    try {
      const signed = await signGatePassAction({
        mode,
        addressesV3,
        signerAddress: account,
        ticket,
      });
      setSignedPasses((prev) => ({ ...prev, [ticket.id]: signed }));
      notifyOk(`Código de acceso activado para tu entrada #${ticket.id} (válido 60 segundos).`);
    } catch (err) {
      notifyErr(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleInspectGateTicket(explicitId) {
    const idToFind = (explicitId || gateTicketId).trim();
    const found = tickets.find((t) => t.id === idToFind);
    if (!found) {
      setGateTicketData(null);
      notifyErr(`No existe la entrada #${idToFind}`);
      return null;
    }
    setGateTicketId(idToFind);
    setGateTicketData(found);
    return found;
  }

  async function handleValidateGate(payload) {
    setLoading(true);
    try {
      await validateGateAction({ mode, addressesV3, account, payload });
      await refreshData();
      notifyOk(
        `¡Acceso permitido! Entrada #${payload.ticketId} validada correctamente.`
      );
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleFogVerifyLocal(payload) {
    try {
      const res = await fogVerifyLocalAction({ account, payload });
      await refreshData();
      notifyOk(
        `Acceso permitido en ${res.latencyMs} ms · Entrada #${payload.ticketId} verificada.`
      );
      return res;
    } catch (err) {
      notifyErr(err.message);
      throw err;
    }
  }

  async function handleFogFlushBatch() {
    setLoading(true);
    try {
      const res = await fogFlushBatchAction({
        mode,
        addressesV3,
        account,
        batchItems: fogCache.pendingBatch || [],
      });
      await refreshData();
      notifyOk(
        `Se han guardado ${res.count} accesos registrados correctamente.`
      );
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelEvent(eventId) {
    setLoading(true);
    try {
      await cancelEventAction({ mode, addressesV3, account, eventId });
      await refreshData();
      notifyInfo("Evento cancelado. Los asistentes ya pueden solicitar su reembolso íntegro.");
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSimulateEventEnded(eventId) {
    setLoading(true);
    try {
      await simulateEventEndedAction({ account, eventId });
      await refreshData();
      notifyInfo("Evento marcado como celebrado en prueba. Ya puedes retirar la recaudación.");
    } catch (err) {
      notifyErr(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleClaimRefund(ticket) {
    setLoading(true);
    try {
      await claimRefundAction({ mode, addressesV3, account, ticketId: ticket.id });
      await refreshData();
      notifyOk(`Reembolso de ${ticket.originalPriceEUR} € ingresado en tu saldo.`);
      setSelectedTicketModal(null);
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleWithdrawFunds(eventId) {
    setLoading(true);
    try {
      const res = await withdrawFundsAction({ mode, addressesV3, account, eventId });
      await refreshData();
      notifyOk(
        res?.amountEUR
          ? `Has retirado ${res.amountEUR} € de la recaudación del evento.`
          : "Recaudación retirada correctamente."
      );
    } catch (err) {
      notifyErr(err.reason || err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="ed-shell">
      <Toaster theme="dark" position="bottom-right" richColors closeButton />
      <Navbar
        tab={tab}
        setTab={setTab}
        ticketCount={tickets.length}
        myTicketCount={myTickets.length}
        account={account}
        roleLabel={roleLabel}
        activeRole={activeRole}
        mode={mode}
        onOpenAuth={() => {
          setAuthInitialView("login");
          setAuthModalOpen(true);
        }}
        onOpenRegister={() => {
          setAuthInitialView("register");
          setAuthModalOpen(true);
        }}
        onLogout={handleLogout}
      />

      {tab === "inicio" ? (
        <LandingPage
          events={events}
          tiers={tiers}
          tickets={tickets}
          onNavigateTab={setTab}
          onSelectEvent={(id) => {
            setSelectedEventId(id);
            setTab("comprar");
          }}
          onSwitchDemoRole={handleSwitchDemoByKey}
          onOpenAuth={() => setAuthModalOpen(true)}
        />
      ) : (
        <AnimatePresence mode="wait">
          <PageTransition pageKey={tab}>
            <main className="ed-main-wrap">
              {tab === "comprar" && (
                <BuyTicketTab
                  account={account}
                  balanceEUR={balanceEUR}
                  boughtPerEvent={boughtPerEvent}
                  events={events}
                  tiers={tiers}
                  tickets={tickets}
                  selectedEventId={selectedEventId}
                  setSelectedEventId={setSelectedEventId}
                  selectedTierId={selectedTierId}
                  setSelectedTierId={setSelectedTierId}
                  loading={loading}
                  onFaucet={handleFaucetEUR}
                  onSubmitBuy={handleBuyOfficial}
                  onBuyResale={handleBuyResale}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              )}

              {tab === "mercado" && (
                <MarketTab
                  account={account}
                  balanceEUR={balanceEUR}
                  pendingWithdrawalEUR={pendingWithdrawalEUR}
                  events={events}
                  tiers={tiers}
                  tickets={tickets}
                  filteredTickets={filteredTickets}
                  eventFilter={eventFilter}
                  setEventFilter={setEventFilter}
                  marketFilter={marketFilter}
                  setMarketFilter={setMarketFilter}
                  resalePrices={resalePrices}
                  setResalePrices={setResalePrices}
                  loading={loading}
                  onSelectTicketModal={setSelectedTicketModal}
                  onBuyResale={handleBuyResale}
                  onListResale={handleListResale}
                  onCancelResale={handleCancelResale}
                  onWithdrawPending={handleWithdrawPending}
                />
              )}

              {tab === "mis-entradas" && (
                <MyTicketsTab
                  account={account}
                  balanceEUR={balanceEUR}
                  pendingWithdrawalEUR={pendingWithdrawalEUR}
                  myTickets={myTickets}
                  events={events}
                  tiers={tiers}
                  signedPasses={signedPasses}
                  loading={loading}
                  onSelectTicketModal={setSelectedTicketModal}
                  onSignAntiCopyPass={handleSignAntiCopyPass}
                  onClaimRefund={handleClaimRefund}
                  onWithdrawPending={handleWithdrawPending}
                  onFaucet={handleFaucetEUR}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              )}

              {tab === "puerta" && (
                <GateControlTab
                  mode={mode}
                  account={account}
                  isOrganizer={isOrganizer}
                  isValidator={isValidator}
                  validators={validators}
                  events={events}
                  tiers={tiers}
                  tickets={tickets}
                  signedPasses={signedPasses}
                  fogCache={fogCache}
                  gateTicketId={gateTicketId}
                  setGateTicketId={setGateTicketId}
                  gateTicketData={gateTicketData}
                  loading={loading}
                  onInspectGateTicket={handleInspectGateTicket}
                  onValidateGate={handleValidateGate}
                  onFogVerifyLocal={handleFogVerifyLocal}
                  onFogFlushBatch={handleFogFlushBatch}
                  onSwitchDemoRole={handleSwitchDemoByKey}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              )}

              {tab === "empresa" && (
                <OrganizerPanelTab
                  mode={mode}
                  account={account}
                  isOrganizer={isOrganizer}
                  organizerProfile={profileInfo.organizer}
                  isValidator={isValidator}
                  pendingWithdrawalEUR={pendingWithdrawalEUR}
                  events={events}
                  tiers={tiers}
                  validators={validators}
                  loading={loading}
                  onSwitchDemoRole={handleSwitchDemoByKey}
                  onOpenAuth={() => setAuthModalOpen(true)}
                  onCreateEvent={handleCreateEvent}
                  onSetEventValidator={handleSetEventValidator}
                  onCancelEvent={handleCancelEvent}
                  onSimulateEventEnded={handleSimulateEventEnded}
                  onWithdrawFunds={handleWithdrawFunds}
                  onWithdrawPending={handleWithdrawPending}
                />
              )}
            </main>
          </PageTransition>
        </AnimatePresence>
      )}

      <AuthModal
        open={authModalOpen}
        initialView={authInitialView}
        onClose={() => setAuthModalOpen(false)}
        mode={mode}
        setMode={setMode}
        addressesV3={addressesV3}
        onSaveAddressesV3={handleSaveAddressesV3}
        account={account}
        balanceEUR={balanceEUR}
        authSession={authSession}
        activeRole={activeRole}
        roleLabel={roleLabel}
        onLoginEmail={handleLoginEmail}
        onRegisterEmail={handleRegisterEmail}
        onSelectDemoAccount={handleSelectDemoAccount}
        onConnectMetaMask={handleConnectMetaMask}
        onLogout={handleLogout}
        onFaucet={handleFaucetEUR}
        onResetDemo={handleResetDemo}
        loading={loading}
      />

      <TicketModal
        ticket={selectedTicketModal}
        events={events}
        tiers={tiers}
        account={account}
        signedPass={selectedTicketModal ? signedPasses[selectedTicketModal.id] : null}
        loading={loading}
        onSignAntiCopyPass={handleSignAntiCopyPass}
        onListResale={handleListResale}
        onCancelResale={handleCancelResale}
        onClaimRefund={handleClaimRefund}
        onClose={() => setSelectedTicketModal(null)}
      />
    </div>
  );
}

export default App;
