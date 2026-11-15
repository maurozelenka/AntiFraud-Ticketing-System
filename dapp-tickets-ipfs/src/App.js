import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Buffer } from "buffer";
import "./App.css";
import { fetchFromIPFSGateway, uploadBufferToIPFS } from "./services/ipfsService";
import {
  buyOfficialTicket,
  buyResaleTicket,
  connectMetaMaskWallet,
  fetchEventAndTickets,
  listTicketResale,
  validateGateAccess,
} from "./services/ticketContractService";
import Navbar from "./components/Navbar";
import HeroCarousel from "./components/HeroCarousel";
import EventPosterTab from "./components/EventPosterTab";
import BuyTicketTab from "./components/BuyTicketTab";
import MarketTab from "./components/MarketTab";
import GateControlTab from "./components/GateControlTab";
import TicketModal from "./components/TicketModal";
import LandingPage from "./components/LandingPage";

function App() {
  const [tab, setTab] = useState("inicio");
  const [marketFilter, setMarketFilter] = useState("todas");
  const [selectedTicketModal, setSelectedTicketModal] = useState(null);
  const [connected, setConnected] = useState(false);
  const [account, setAccount] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const [eventInfo, setEventInfo] = useState({
    name: "",
    posterCID: "",
    organizer: "",
    priceETH: "0",
    maxResaleETH: "0",
    markupPct: "0",
    totalTickets: "0",
    ticketsSold: "0",
  });
  const [posterContent, setPosterContent] = useState("");
  const [tickets, setTickets] = useState([]);

  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [lastCid, setLastCid] = useState("");

  const [resalePrices, setResalePrices] = useState({});
  const [gateTicketId, setGateTicketId] = useState("1");
  const [gateTicketData, setGateTicketData] = useState(null);

  const posterJson = useMemo(() => {
    if (!posterContent) return null;
    try {
      return JSON.parse(posterContent);
    } catch {
      return null;
    }
  }, [posterContent]);

  const loadContractData = useCallback(async () => {
    try {
      const data = await fetchEventAndTickets();
      setEventInfo(data.eventInfo);
      setTickets(data.tickets);

      if (data.eventInfo.posterCID) {
        const content = await fetchFromIPFSGateway(data.eventInfo.posterCID);
        if (content) setPosterContent(content);
      }
    } catch (err) {
      setStatusMsg(`Error cargando datos de Sepolia: ${err.message}`);
    }
  }, []);

  useEffect(() => {
    loadContractData();
  }, [loadContractData]);

  async function handleConnectWallet() {
    try {
      const addr = await connectMetaMaskWallet();
      setAccount(addr);
      setConnected(true);
      setStatusMsg(`Cuenta conectada: ${addr}`);
    } catch (err) {
      setStatusMsg(err.message);
    }
  }

  function handleFileChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    setSelectedFileName(file.name);
    const reader = new window.FileReader();
    reader.readAsArrayBuffer(file);
    reader.onloadend = () => setSelectedFile(Buffer.from(reader.result));
  }

  async function handleBuyOfficial(e) {
    e.preventDefault();
    if (!connected || !window.ethereum) {
      setStatusMsg("Conecta MetaMask antes de comprar una entrada.");
      return;
    }
    setLoading(true);
    try {
      setStatusMsg("Guardando resguardo en IPFS...");
      const payload =
        selectedFile ||
        Buffer.from(
          JSON.stringify(
            {
              evento: eventInfo.name,
              comprador: account,
              fecha: new Date().toISOString(),
              tipo: "Entrada Oficial",
            },
            null,
            2
          )
        );
      const cid = await uploadBufferToIPFS(payload, selectedFileName || `entrada_${Date.now()}.json`);
      setLastCid(cid);

      setStatusMsg(`Archivo guardado (${cid}). Confirmando compra en Sepolia...`);
      const txHash = await buyOfficialTicket(cid, eventInfo.priceETH);
      setStatusMsg(`Entrada comprada correctamente. Transacción: ${txHash}`);
      await loadContractData();
    } catch (err) {
      setStatusMsg(`Error en la compra: ${err.reason || err.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleListResale(ticketId) {
    if (!connected || !window.ethereum) {
      setStatusMsg("Conecta MetaMask para poner una entrada en reventa.");
      return;
    }
    const priceStr = resalePrices[ticketId] || eventInfo.maxResaleETH;
    setLoading(true);
    try {
      await listTicketResale(ticketId, priceStr);
      setStatusMsg(`Entrada #${ticketId} puesta en reventa por ${priceStr} ETH.`);
      await loadContractData();
    } catch (err) {
      setStatusMsg(`Operación rechazada por el contrato: ${err.reason || err.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function handleBuyResale(ticket) {
    if (!connected || !window.ethereum) {
      setStatusMsg("Conecta MetaMask para comprar en reventa.");
      return;
    }
    setLoading(true);
    try {
      setStatusMsg("Creando nuevo resguardo en IPFS para el comprador...");
      const receiptBuf = Buffer.from(
        JSON.stringify(
          {
            ticketId: ticket.id,
            evento: eventInfo.name,
            nuevoTitular: account,
            vendedorAnterior: ticket.owner,
            precioETH: ticket.resalePriceETH,
            fecha: new Date().toISOString(),
          },
          null,
          2
        )
      );
      const newCid = await uploadBufferToIPFS(receiptBuf, `reventa_entrada_${ticket.id}_${Date.now()}.json`);
      await buyResaleTicket(ticket.id, newCid, ticket.resalePriceETH);
      setStatusMsg(`Reventa completada. Nuevo archivo IPFS: ${newCid}`);
      await loadContractData();
    } catch (err) {
      setStatusMsg(`Error en reventa: ${err.reason || err.message}`);
    } finally {
      setLoading(false);
    }
  }

  function handleInspectGateTicket() {
    const found = tickets.find((t) => t.id === gateTicketId.trim());
    if (!found) {
      setGateTicketData(null);
      setStatusMsg(`No existe la entrada #${gateTicketId}`);
      return;
    }
    setGateTicketData(found);
  }

  async function handleValidateGate() {
    if (!connected || !window.ethereum) {
      setStatusMsg("Conecta la cuenta del organizador en MetaMask.");
      return;
    }
    setLoading(true);
    try {
      await validateGateAccess(gateTicketId);
      setStatusMsg(`Entrada #${gateTicketId} validada en puerta y marcada como usada.`);
      await loadContractData();
      handleInspectGateTicket();
    } catch (err) {
      setStatusMsg(`Error al validar acceso: ${err.reason || err.message}`);
    } finally {
      setLoading(false);
    }
  }

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (marketFilter === "reventa") return !t.isUsed && t.isForSale;
      if (marketFilter === "validas") return !t.isUsed && !t.isForSale;
      if (marketFilter === "usadas") return t.isUsed;
      return true;
    });
  }, [tickets, marketFilter]);

  const soldPct =
    Number(eventInfo.totalTickets) > 0
      ? Math.min(100, Math.round((Number(eventInfo.ticketsSold) / Number(eventInfo.totalTickets)) * 100))
      : 0;

  return (
    <div>
      <Navbar
        tab={tab}
        setTab={setTab}
        ticketCount={tickets.length}
        connected={connected}
        account={account}
        onConnectWallet={handleConnectWallet}
      />

      {tab === "inicio" && (
        <>
          <HeroCarousel
            eventInfo={eventInfo}
            posterJson={posterJson}
            ticketCount={tickets.length}
            soldPct={soldPct}
            onNavigateTab={setTab}
            onSelectDemoEvent={(eventTitle) => {
              setStatusMsg(
                `Evento de catálogo "${eventTitle}". El evento activo ahora mismo en Sepolia para pruebas reales es "${eventInfo.name}".`
              );
              setTab("mercado");
            }}
          />
          <LandingPage onNavigateTab={setTab} />
        </>
      )}

      {(tab !== "inicio" || statusMsg) && (
        <main className="main-wrap">
          {statusMsg && <div className="alert-bar">{statusMsg}</div>}

          {tab === "evento" && (
            <EventPosterTab eventInfo={eventInfo} posterJson={posterJson} posterContent={posterContent} />
          )}

          {tab === "comprar" && (
            <BuyTicketTab
              eventInfo={eventInfo}
              selectedFileName={selectedFileName}
              lastCid={lastCid}
              loading={loading}
              onFileChange={handleFileChange}
              onSubmitBuy={handleBuyOfficial}
            />
          )}

          {tab === "mercado" && (
            <MarketTab
              eventInfo={eventInfo}
              tickets={tickets}
              filteredTickets={filteredTickets}
              marketFilter={marketFilter}
              setMarketFilter={setMarketFilter}
              resalePrices={resalePrices}
              setResalePrices={setResalePrices}
              loading={loading}
              onSelectTicketModal={setSelectedTicketModal}
              onBuyResale={handleBuyResale}
              onListResale={handleListResale}
            />
          )}

          {tab === "puerta" && (
            <GateControlTab
              gateTicketId={gateTicketId}
              setGateTicketId={setGateTicketId}
              gateTicketData={gateTicketData}
              loading={loading}
              onInspectGateTicket={handleInspectGateTicket}
              onValidateGate={handleValidateGate}
            />
          )}
        </main>
      )}

      <TicketModal
        ticket={selectedTicketModal}
        eventInfo={eventInfo}
        posterJson={posterJson}
        onClose={() => setSelectedTicketModal(null)}
      />
    </div>
  );
}

export default App;
