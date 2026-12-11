import { ethers } from "ethers";
import { putSimulatedIPFS } from "./ipfsService";
import { getUnlockedWalletForAddress } from "./authService";
import {
  DEFAULT_DEMO_CHAIN_ID,
  DEMO_V3_CONTRACT_REF,
  GATE_CHECK_TYPES,
  getGateEIP712Domain,
  verifyGateEIP712,
} from "../utils/formatters";
import { buildMerkleTree, verifyMerkleProof } from "../utils/merkle";

const DEMO_STATE_KEY = "fairpass_v3_demo_state_v16";

export const LOCAL_VENUE_BANNERS = [
  { label: "Edificio Área Científica (UDC)", url: "/assets/banners/area_cientifica.jpg" },
  { label: "Estadio Abanca-Balaídos (Vigo)", url: "/assets/banners/balaidos.jpg" },
  { label: "Festival Monte do Gozo (Atardecer)", url: "/assets/banners/banner_son_do_camino.jpg" },
  { label: "Palacio de la Ópera (A Coruña)", url: "/assets/banners/palacio_opera.jpg" },
  { label: "Monte do Gozo (Santiago)", url: "/assets/banners/monte_gozo.jpg" },
  { label: "Estadio de Riazor", url: "/assets/banners/riazor.jpg" },
  { label: "Plaza de María Pita", url: "/assets/banners/maria_pita.jpg" },
];

export function getEventBannerUrl(event) {
  if (!event) return "/assets/banners/area_cientifica.jpg";
  if (event.bannerUrl) return event.bannerUrl;
  const n = (event.name || "").toLowerCase();
  if (n.includes("derbi") || n.includes("celta") || n.includes("deportivo") || n.includes("estadio")) {
    return "/assets/banners/balaidos.jpg";
  }
  if (n.includes("camiño") || n.includes("gozo")) return "/assets/banners/banner_son_do_camino.jpg";
  if (n.includes("ópera") || n.includes("opera") || n.includes("sinfón")) {
    return "/assets/banners/palacio_opera.jpg";
  }
  if (n.includes("udc")) return "/assets/banners/area_cientifica.jpg";
  const id = String(event.id || "");
  if (id === "4") return "/assets/banners/balaidos.jpg";
  if (id === "2") return "/assets/banners/banner_son_do_camino.jpg";
  if (id === "3") return "/assets/banners/palacio_opera.jpg";
  return "/assets/banners/area_cientifica.jpg";
}

// Deterministic demo wallets so real EIP-712 typed-data signatures work locally
const DEMO_WALLETS = {
  organizer: new ethers.Wallet("0x1111111111111111111111111111111111111111111111111111111111111111"),
  validator: new ethers.Wallet("0x2222222222222222222222222222222222222222222222222222222222222222"),
  buyer1: new ethers.Wallet("0x3333333333333333333333333333333333333333333333333333333333333333"),
  buyer2: new ethers.Wallet("0x4444444444444444444444444444444444444444444444444444444444444444"),
};

export const DEMO_ACCOUNTS_INFO = [
  {
    key: "organizer",
    role: "organizer",
    label: "Organizador de eventos",
    name: "Galicia Live Events S.L.",
    email: "empresa@fairpass.es",
    address: DEMO_WALLETS.organizer.address,
    subtitle: "Publica conciertos, gestiona aforos y personal de puerta",
  },
  {
    key: "validator",
    role: "validator",
    label: "Personal de puerta",
    name: "Ana (Torno Puerta A)",
    email: "ana@fairpass.es",
    address: DEMO_WALLETS.validator.address,
    assignedCompany: DEMO_WALLETS.organizer.address,
    subtitle: "Escanea entradas al instante en el acceso al recinto",
  },
  {
    key: "buyer1",
    role: "buyer",
    label: "Asistente (Club de Fans)",
    name: "Asistente Demo 1",
    email: "usuario1@fairpass.es",
    address: DEMO_WALLETS.buyer1.address,
    subtitle: "Tiene entradas compradas y acceso a preventa exclusiva",
  },
  {
    key: "buyer2",
    role: "buyer",
    label: "Asistente",
    name: "Asistente Demo 2",
    email: "usuario2@fairpass.es",
    address: DEMO_WALLETS.buyer2.address,
    subtitle: "Compra entradas oficiales o en reventa segura",
  },
];

function formatUnits6(bn) {
  return Number(ethers.utils.formatUnits(bn, 6)).toFixed(2);
}

function parseUnits6(val) {
  const cleaned = String(val || "0").replace(",", ".").trim();
  return ethers.utils.parseUnits(cleaned, 6);
}

function computeMaxResaleEUR(priceEUR, maxMarkupPct) {
  const priceUnits = parseUnits6(priceEUR);
  const maxUnits = priceUnits.add(priceUnits.mul(Number(maxMarkupPct)).div(100));
  return formatUnits6(maxUnits);
}

function createInitialState() {
  const nowSec = Math.floor(Date.now() / 1000);

  const poster1Cid = putSimulatedIPFS(
    JSON.stringify(
      {
        titulo: "Concierto UDC FairPass 2027",
        recinto: "Auditorio UDC · Campus de Elviña, A Coruña",
        fecha: "20 dic 2027 · 21:00 h",
        organizador: "Galicia Live Events S.L.",
        moneda: "FP-EUR (MockEUR ERC-20)",
        descripcion:
          "Una noche de música en directo en el Campus de Elviña con bandas invitadas, sesiones de DJ y zona gastronómica al aire libre.",
        posterImage: "/assets/banners/area_cientifica.jpg",
      },
      null,
      2
    )
  );

  const terms1Cid = putSimulatedIPFS(
    JSON.stringify(
      {
        reembolsoNominal:
          "Ante cancelación, el titular actual reclama mediante claimRefund() el valor nominal oficial custodiado en el escrow del evento.",
        topeReventa: "Tope +10% protegido por contrato (_update bloquea transferencias externas).",
        privacidad: "Los datos personales nunca suben en claro; solo se almacena hash keccak256 con salt.",
      },
      null,
      2
    )
  );

  const commem1Cid = putSimulatedIPFS(
    JSON.stringify(
      {
        tipo: "Coleccionable Digital Soulbound (ERC-721 Post-Evento)",
        evento: "Concierto UDC FairPass 2026",
        beneficio: "Acceso prioritario a preventa Merkle 2027 y descarga de póster oficial HD.",
        image: "/assets/banners/hero_concert_stage.jpg",
      },
      null,
      2
    )
  );

  const tier1MetaCid = putSimulatedIPFS(
    JSON.stringify(
      {
        evento: "Concierto UDC FairPass 2026",
        zona: "Entrada General",
        fijadoPor: "Organizador (metadatos inmutables en IPFS)",
        precioNominalEUR: "45.00",
        acceso: "Puerta A · Platea Central",
      },
      null,
      2
    )
  );

  const tier2MetaCid = putSimulatedIPFS(
    JSON.stringify(
      {
        evento: "Concierto UDC FairPass 2026",
        zona: "Zona VIP Backstage",
        fijadoPor: "Organizador (metadatos inmutables en IPFS)",
        precioNominalEUR: "95.00",
        acceso: "Puerta VIP · Backstage & Barra Privada",
      },
      null,
      2
    )
  );

  const poster2Cid = putSimulatedIPFS(
    JSON.stringify(
      {
        titulo: "O Son do Camiño 2027",
        recinto: "Monte do Gozo · Santiago de Compostela",
        fecha: "11 jul 2027 · 19:30 h",
        organizador: "Galicia Live Events S.L.",
        descripcion:
          "El gran festival de Galicia regresa al Auditorio do Monte do Gozo con dos escenarios principales, artistas internacionales y zonas de descanso al aire libre.",
        posterImage: "/assets/banners/monte_gozo.jpg",
      },
      null,
      2
    )
  );

  const terms2Cid = putSimulatedIPFS(
    JSON.stringify(
      {
        preventaMerkle: "Solo las carteras incluidas en la raíz Merkle del organizador compran en fase de preventa.",
        reembolsoNominal: "Reembolso pull-payment por valor nominal oficial ante cancelación.",
      },
      null,
      2
    )
  );

  const commem2Cid = putSimulatedIPFS(
    JSON.stringify(
      {
        tipo: "Coleccionable Digital Soulbound (ERC-721 Post-Evento)",
        evento: "O Son do Camiño — Edición Blockchain",
        beneficio: "Insignia de asistente verificado + 10% descuento merchandising oficial.",
        image: "/assets/banners/hero_festival_wheel.jpg",
      },
      null,
      2
    )
  );

  const tier3MetaCid = putSimulatedIPFS(
    JSON.stringify(
      {
        evento: "O Son do Camiño — Edición Blockchain",
        zona: "Abono Pista Preventa",
        fijadoPor: "Organizador (metadatos inmutables en IPFS)",
        precioNominalEUR: "65.00",
      },
      null,
      2
    )
  );

  const poster3Cid = putSimulatedIPFS(
    JSON.stringify(
      {
        titulo: "Noche Sinfónica · Palacio de la Ópera",
        recinto: "Palacio de la Ópera · A Coruña",
        fecha: "Evento celebrado · Liquidación desbloqueada",
        organizador: "Galicia Live Events S.L.",
        posterImage: "/assets/banners/palacio_opera.jpg",
      },
      null,
      2
    )
  );

  const commem3Cid = putSimulatedIPFS(
    JSON.stringify(
      {
        tipo: "Coleccionable Digital Soulbound",
        evento: "Noche Sinfónica · Palacio de la Ópera",
        beneficio: "Grabación en directo desbloqueada para titulares validados.",
        image: "/assets/banners/palacio_opera.jpg",
      },
      null,
      2
    )
  );

  const tier4MetaCid = putSimulatedIPFS(
    JSON.stringify(
      {
        evento: "Noche Sinfónica · Palacio de la Ópera",
        zona: "Butaca Patio Central",
        fijadoPor: "Organizador",
        precioNominalEUR: "60.00",
      },
      null,
      2
    )
  );

  const poster4Cid = putSimulatedIPFS(
    JSON.stringify(
      {
        titulo: "RC Celta vs RC Deportivo · O Noso Derbi",
        recinto: "Estadio Abanca-Balaídos · Vigo",
        fecha: "14 feb 2027 · 18:30 h",
        organizador: "Galicia Live Events S.L.",
        descripcion:
          "El gran derbi gallego regresa a Balaídos. Vive el ambiente de las grandes tardes de fútbol en directo.",
        posterImage: "/assets/banners/riazor.jpg",
      },
      null,
      2
    )
  );

  const commem4Cid = putSimulatedIPFS(
    JSON.stringify(
      {
        tipo: "Recuerdo Digital Oficial",
        evento: "RC Celta vs RC Deportivo · O Noso Derbi",
        beneficio: "Insignia oficial del derbi gallego.",
        image: "/assets/banners/riazor.jpg",
      },
      null,
      2
    )
  );

  const tier5MetaCid = putSimulatedIPFS(
    JSON.stringify(
      {
        evento: "RC Celta vs RC Deportivo · O Noso Derbi",
        zona: "Grada Tribuna",
        fijadoPor: "Organizador",
        precioNominalEUR: "55.00",
      },
      null,
      2
    )
  );

  const tier6MetaCid = putSimulatedIPFS(
    JSON.stringify(
      {
        evento: "RC Celta vs RC Deportivo · O Noso Derbi",
        zona: "Grada Preferencia",
        fijadoPor: "Organizador",
        precioNominalEUR: "38.00",
      },
      null,
      2
    )
  );

  // Merkle whitelist for Event #2 includes Buyer 1 ONLY -> Buyer 2 gets rejected in presale
  const presaleWhitelistEv2 = [DEMO_WALLETS.buyer1.address];
  const merkleEv2 = buildMerkleTree(presaleWhitelistEv2);

  return {
    organizers: {
      [DEMO_WALLETS.organizer.address.toLowerCase()]: {
        wallet: DEMO_WALLETS.organizer.address,
        name: "Galicia Live Events S.L.",
        metadataCID: poster1Cid,
        active: true,
      },
    },
    buyers: {
      [DEMO_WALLETS.buyer1.address.toLowerCase()]: {
        wallet: DEMO_WALLETS.buyer1.address,
        displayName: "Asistente Demo 1",
        registered: true,
      },
      [DEMO_WALLETS.buyer2.address.toLowerCase()]: {
        wallet: DEMO_WALLETS.buyer2.address,
        displayName: "Asistente Demo 2",
        registered: true,
      },
    },
    balancesEUR: {
      [DEMO_WALLETS.organizer.address.toLowerCase()]: "250.00",
      [DEMO_WALLETS.validator.address.toLowerCase()]: "100.00",
      [DEMO_WALLETS.buyer1.address.toLowerCase()]: "500.00",
      [DEMO_WALLETS.buyer2.address.toLowerCase()]: "500.00",
    },
    pendingWithdrawalsEUR: {
      [DEMO_WALLETS.organizer.address.toLowerCase()]: "4.75",
      [DEMO_WALLETS.buyer1.address.toLowerCase()]: "45.00",
    },
    eventValidators: {
      1: {
        [DEMO_WALLETS.validator.address.toLowerCase()]: {
          validator: DEMO_WALLETS.validator.address,
          label: "Ana — Torno Fog Puerta A",
          active: true,
        },
      },
      3: {
        [DEMO_WALLETS.validator.address.toLowerCase()]: {
          validator: DEMO_WALLETS.validator.address,
          label: "Ana — Acceso Sinfónica",
          active: true,
        },
      },
      4: {
        [DEMO_WALLETS.validator.address.toLowerCase()]: {
          validator: DEMO_WALLETS.validator.address,
          label: "Ana — Torno Balaídos",
          active: true,
        },
      },
    },
    events: [
      {
        id: "1",
        organizer: DEMO_WALLETS.organizer.address,
        companyName: "Galicia Live Events S.L.",
        name: "Concierto UDC FairPass 2027",
        venue: "Auditorio UDC · A Coruña",
        date: "20 dic 2027 · 21:00 h",
        bannerUrl: "/assets/banners/area_cientifica.jpg",
        posterCID: poster1Cid,
        termsCID: terms1Cid,
        commemorativeCID: commem1Cid,
        presaleStartTime: nowSec - 86400,
        publicSaleStartTime: nowSec - 3600,
        resaleDeadline: nowSec + 7 * 86400,
        eventStartTime: nowSec + 8 * 86400,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 4,
        presaleMerkleRoot: ethers.constants.HashZero,
        presaleWhitelist: [],
        cancelled: false,
        totalSold: 2,
        escrowedRevenueEUR: "140.00",
        totalRoyaltiesPaidEUR: "4.75",
        fundsWithdrawn: false,
      },
      {
        id: "4",
        organizer: DEMO_WALLETS.organizer.address,
        companyName: "Galicia Live Events S.L.",
        name: "RC Celta vs RC Deportivo · O Noso Derbi",
        venue: "Estadio Abanca-Balaídos · Vigo",
        venueType: "stadium",
        date: "14 feb 2027 · 18:30 h",
        bannerUrl: "/assets/banners/balaidos.jpg",
        posterCID: poster4Cid,
        termsCID: terms1Cid,
        commemorativeCID: commem4Cid,
        presaleStartTime: nowSec - 86400,
        publicSaleStartTime: nowSec - 3600,
        resaleDeadline: nowSec + 14 * 86400,
        eventStartTime: nowSec + 15 * 86400,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 4,
        presaleMerkleRoot: ethers.constants.HashZero,
        presaleWhitelist: [],
        cancelled: false,
        totalSold: 13,
        escrowedRevenueEUR: "613.00",
        totalRoyaltiesPaidEUR: "0.00",
        fundsWithdrawn: false,
      },
      {
        id: "2",
        organizer: DEMO_WALLETS.organizer.address,
        companyName: "Galicia Live Events S.L.",
        name: "O Son do Camiño 2027",
        venue: "Monte do Gozo · Santiago",
        date: "11 jul 2027 · 19:30 h",
        bannerUrl: "/assets/banners/banner_son_do_camino.jpg",
        posterCID: poster2Cid,
        termsCID: terms2Cid,
        commemorativeCID: commem2Cid,
        presaleStartTime: nowSec - 3600,
        publicSaleStartTime: nowSec + 2 * 86400,
        resaleDeadline: nowSec + 10 * 86400,
        eventStartTime: nowSec + 11 * 86400,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 2,
        presaleMerkleRoot: merkleEv2.root,
        presaleWhitelist: presaleWhitelistEv2,
        cancelled: false,
        totalSold: 0,
        escrowedRevenueEUR: "0.00",
        totalRoyaltiesPaidEUR: "0.00",
        fundsWithdrawn: false,
      },
      {
        id: "3",
        organizer: DEMO_WALLETS.organizer.address,
        companyName: "Galicia Live Events S.L.",
        name: "Noche Sinfónica · Palacio de la Ópera",
        venue: "Palacio de la Ópera · A Coruña",
        date: "15 nov 2026 · Celebrado",
        bannerUrl: "/assets/banners/palacio_opera.jpg",
        posterCID: poster3Cid,
        termsCID: terms1Cid,
        commemorativeCID: commem3Cid,
        presaleStartTime: nowSec - 15 * 86400,
        publicSaleStartTime: nowSec - 14 * 86400,
        resaleDeadline: nowSec - 7200,
        eventStartTime: nowSec - 3600,
        maxMarkupPercentage: 10,
        organizerRoyaltyBps: 500,
        maxTicketsPerWallet: 4,
        presaleMerkleRoot: ethers.constants.HashZero,
        presaleWhitelist: [],
        cancelled: false,
        totalSold: 2,
        escrowedRevenueEUR: "120.00",
        totalRoyaltiesPaidEUR: "0.00",
        fundsWithdrawn: false,
      },
    ],
    tiers: [
      {
        id: "1",
        eventId: "1",
        name: "Entrada General",
        priceEUR: "45.00",
        maxResaleEUR: computeMaxResaleEUR("45.00", 10),
        totalSupply: 40,
        sold: 6,
        takenSeats: [1, 5, 6, 14, 15, 23],
        metadataCID: tier1MetaCid,
      },
      {
        id: "2",
        eventId: "1",
        name: "Zona VIP Backstage",
        priceEUR: "95.00",
        maxResaleEUR: computeMaxResaleEUR("95.00", 10),
        totalSupply: 12,
        sold: 3,
        takenSeats: [2, 4, 9],
        metadataCID: tier2MetaCid,
      },
      {
        id: "3",
        eventId: "2",
        name: "Abono General · Pista",
        priceEUR: "65.00",
        maxResaleEUR: computeMaxResaleEUR("65.00", 10),
        totalSupply: 50,
        sold: 4,
        takenSeats: [3, 4, 12, 18],
        metadataCID: tier3MetaCid,
      },
      {
        id: "12",
        eventId: "2",
        name: "Zona VIP",
        priceEUR: "135.00",
        maxResaleEUR: computeMaxResaleEUR("135.00", 10),
        totalSupply: 20,
        sold: 3,
        takenSeats: [2, 5, 9],
        metadataCID: tier3MetaCid,
      },
      {
        id: "4",
        eventId: "3",
        name: "Butaca Patio Central",
        priceEUR: "60.00",
        maxResaleEUR: computeMaxResaleEUR("60.00", 10),
        totalSupply: 30,
        sold: 5,
        takenSeats: [1, 2, 7, 8, 16],
        metadataCID: tier4MetaCid,
      },
      {
        id: "5",
        eventId: "4",
        name: "Tribuna Baixa",
        priceEUR: "60.00",
        maxResaleEUR: computeMaxResaleEUR("60.00", 10),
        totalSupply: 50,
        sold: 7,
        takenSeats: [2, 3, 7, 14, 15, 22, 29],
        metadataCID: tier5MetaCid,
      },
      {
        id: "6",
        eventId: "4",
        name: "Tribuna Alta",
        priceEUR: "50.00",
        maxResaleEUR: computeMaxResaleEUR("50.00", 10),
        totalSupply: 50,
        sold: 6,
        takenSeats: [1, 4, 8, 12, 19, 25],
        metadataCID: tier5MetaCid,
      },
      {
        id: "7",
        eventId: "4",
        name: "Río Baixo",
        priceEUR: "46.00",
        maxResaleEUR: computeMaxResaleEUR("46.00", 10),
        totalSupply: 50,
        sold: 6,
        takenSeats: [1, 4, 5, 11, 18, 25],
        metadataCID: tier6MetaCid,
      },
      {
        id: "8",
        eventId: "4",
        name: "Río Alto",
        priceEUR: "38.00",
        maxResaleEUR: computeMaxResaleEUR("38.00", 10),
        totalSupply: 50,
        sold: 5,
        takenSeats: [3, 6, 13, 20, 27],
        metadataCID: tier6MetaCid,
      },
      {
        id: "9",
        eventId: "4",
        name: "Gol",
        priceEUR: "28.00",
        maxResaleEUR: computeMaxResaleEUR("28.00", 10),
        totalSupply: 50,
        sold: 5,
        takenSeats: [3, 8, 9, 16, 21],
        metadataCID: tier6MetaCid,
      },
      {
        id: "10",
        eventId: "4",
        name: "Marcador Baixo",
        priceEUR: "30.00",
        maxResaleEUR: computeMaxResaleEUR("30.00", 10),
        totalSupply: 50,
        sold: 4,
        takenSeats: [5, 6, 12, 19],
        metadataCID: tier6MetaCid,
      },
      {
        id: "11",
        eventId: "4",
        name: "Marcador Alto",
        priceEUR: "25.00",
        maxResaleEUR: computeMaxResaleEUR("25.00", 10),
        totalSupply: 50,
        sold: 4,
        takenSeats: [2, 9, 14, 24],
        metadataCID: tier6MetaCid,
      },
    ],
    tickets: [
      {
        id: "1",
        eventId: "1",
        tierId: "1",
        seatNumber: 1,
        owner: DEMO_WALLETS.buyer1.address,
        originalPriceEUR: "45.00",
        isUsed: false,
        isForSale: false,
        refunded: false,
        resalePriceEUR: "0.00",
        validationNonce: 0,
        attendeeCommitment: ethers.utils.keccak256(
          ethers.utils.toUtf8Bytes("FairPassV3|Asistente Demo 1|FP-01|demoSalt1")
        ),
        cidIPFS: tier1MetaCid,
      },
      {
        id: "2",
        eventId: "1",
        tierId: "2",
        seatNumber: 4,
        owner: DEMO_WALLETS.buyer2.address,
        originalPriceEUR: "95.00",
        isUsed: false,
        isForSale: true,
        refunded: false,
        resalePriceEUR: "104.50",
        validationNonce: 0,
        attendeeCommitment: ethers.constants.HashZero,
        cidIPFS: tier2MetaCid,
      },
      {
        id: "3",
        eventId: "3",
        tierId: "4",
        seatNumber: 1,
        owner: DEMO_WALLETS.buyer1.address,
        originalPriceEUR: "60.00",
        isUsed: true,
        isForSale: false,
        refunded: false,
        resalePriceEUR: "0.00",
        validationNonce: 1,
        attendeeCommitment: ethers.constants.HashZero,
        cidIPFS: commem3Cid,
      },
      {
        id: "4",
        eventId: "3",
        tierId: "4",
        seatNumber: 2,
        owner: DEMO_WALLETS.buyer2.address,
        originalPriceEUR: "60.00",
        isUsed: false,
        isForSale: false,
        refunded: false,
        resalePriceEUR: "0.00",
        validationNonce: 0,
        attendeeCommitment: ethers.constants.HashZero,
        cidIPFS: tier4MetaCid,
      },
    ],
    fogCache: {
      validatedIds: {},
      pendingBatch: [],
    },
  };
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(DEMO_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.events && parsed.tiers && parsed.tickets && parsed.balancesEUR) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  const fresh = createInitialState();
  saveState(fresh);
  return fresh;
}

function saveState(state) {
  try {
    window.localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function resetDemoState() {
  const fresh = createInitialState();
  saveState(fresh);
  return fresh;
}

export function getDemoWalletForAddress(address) {
  if (!address) return null;
  const lower = address.toLowerCase();
  const predefined = Object.values(DEMO_WALLETS).find(
    (w) => w.address.toLowerCase() === lower
  );
  if (predefined) return predefined;
  return getUnlockedWalletForAddress(address);
}

export function ensureUserDemoProfile({ address, name, role = "buyer", companyDesc = "" }) {
  if (!address) return null;
  const state = loadState();
  const key = address.toLowerCase();

  if (state.balancesEUR[key] === undefined) {
    state.balancesEUR[key] = "500.00";
  }

  if (role === "organizer") {
    state.organizers[key] = {
      wallet: address,
      name: String(name || "Organizador").trim(),
      metadataCID: companyDesc || "",
      active: true,
    };
  } else if (role === "buyer") {
    state.buyers[key] = {
      wallet: address,
      displayName: String(name || "Asistente").trim(),
      registered: true,
    };
  }

  saveState(state);
  return { address, balanceEUR: state.balancesEUR[key] };
}

export function getDemoPlatformData(account = "") {
  const state = loadState();
  const validatorsFlat = [];
  for (const [evId, mapObj] of Object.entries(state.eventValidators || {})) {
    for (const v of Object.values(mapObj || {})) {
      validatorsFlat.push({
        eventId: String(evId),
        validator: v.validator,
        assignedCompany: DEMO_WALLETS.organizer.address,
        label: v.label,
        active: v.active,
      });
    }
  }
  const lower = account ? account.toLowerCase() : "";
  const boughtPerEventByUser = {};
  if (lower) {
    for (const ev of state.events) {
      boughtPerEventByUser[ev.id] = state.tickets.filter(
        (t) => t.eventId === ev.id && t.owner.toLowerCase() === lower
      ).length;
    }
  }

  return {
    events: state.events,
    tiers: state.tiers,
    tickets: state.tickets,
    organizers: Object.values(state.organizers),
    buyers: Object.values(state.buyers),
    validators: validatorsFlat,
    balanceEUR: lower ? state.balancesEUR[lower] || "500.00" : "0.00",
    pendingWithdrawalEUR: lower ? state.pendingWithdrawalsEUR[lower] || "0.00" : "0.00",
    boughtPerEvent: boughtPerEventByUser,
    fogCache: state.fogCache || { validatedIds: {}, pendingBatch: [] },
  };
}

export function demoFaucetEUR(address) {
  if (!address) throw new Error("Inicia sesión para recibir FP-EUR de prueba.");
  const state = loadState();
  const key = address.toLowerCase();
  const cur = parseUnits6(state.balancesEUR[key] || "0.00");
  state.balancesEUR[key] = formatUnits6(cur.add(parseUnits6("500.00")));
  saveState(state);
  return state.balancesEUR[key];
}

export function demoRegisterBuyer(address, displayName) {
  if (!address) throw new Error("Conecta una cuenta primero.");
  if (!displayName || !displayName.trim()) throw new Error("Introduce un nombre para registrarte.");
  const state = loadState();
  const key = address.toLowerCase();
  state.buyers[key] = {
    wallet: address,
    displayName: displayName.trim(),
    registered: true,
  };
  if (!state.balancesEUR[key]) state.balancesEUR[key] = "500.00";
  saveState(state);
  return state.buyers[key];
}

export function demoRegisterOrganizer(address, companyName, metadataCID) {
  if (!address) throw new Error("Conecta una cuenta primero.");
  if (!companyName || !companyName.trim()) throw new Error("Introduce el nombre de la empresa.");
  const state = loadState();
  const key = address.toLowerCase();
  state.organizers[key] = {
    wallet: address,
    name: companyName.trim(),
    metadataCID: metadataCID || "",
    active: true,
  };
  if (!state.balancesEUR[key]) state.balancesEUR[key] = "500.00";
  saveState(state);
  return state.organizers[key];
}

export function demoSetEventValidator(organizerAddress, eventId, validatorAddress, label, authorized) {
  const state = loadState();
  const ev = state.events.find((e) => e.id === String(eventId));
  if (!ev) throw new Error("Evento no encontrado.");
  if (ev.organizer.toLowerCase() !== organizerAddress.toLowerCase()) {
    throw new Error("Solo el organizador de este evento puede autorizar su personal de puerta.");
  }
  if (!ethers.utils.isAddress(validatorAddress)) {
    throw new Error("Dirección Ethereum del validador no válida.");
  }
  if (!label || !label.trim()) {
    throw new Error("Indica un nombre o torno para el validador.");
  }
  if (!state.eventValidators[ev.id]) state.eventValidators[ev.id] = {};
  state.eventValidators[ev.id][validatorAddress.toLowerCase()] = {
    validator: ethers.utils.getAddress(validatorAddress),
    label: label.trim(),
    active: Boolean(authorized),
  };
  saveState(state);
  return state.eventValidators[ev.id][validatorAddress.toLowerCase()];
}

export function demoCreateEvent(organizerAddress, params, tierInputs) {
  const state = loadState();
  const org = state.organizers[organizerAddress.toLowerCase()];
  if (!org || !org.active) {
    throw new Error("Solo una empresa organizadora registrada puede crear eventos.");
  }
  if (!params.name || !params.venue || !params.date || !params.posterCID || !params.termsCID) {
    throw new Error("Completa todos los datos del evento, cartel y condiciones en IPFS.");
  }
  if (!tierInputs || tierInputs.length === 0) {
    throw new Error("Añade al menos un tipo de entrada o zona.");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const presaleStartTime = Number(params.presaleStartTime || nowSec - 60);
  const publicSaleStartTime = Number(params.publicSaleStartTime || nowSec - 30);
  const resaleDeadline = Number(params.resaleDeadline || nowSec + 7 * 86400);
  const eventStartTime = Number(params.eventStartTime || nowSec + 8 * 86400);

  if (presaleStartTime > publicSaleStartTime || publicSaleStartTime >= resaleDeadline || resaleDeadline > eventStartTime) {
    throw new Error("Las ventanas temporales son inválidas (Preventa <= Pública < Cierre reventa <= Inicio evento).");
  }

  const maxMarkupPct = Number(params.maxMarkupPercentage ?? 10);
  const royaltyBps = Number(params.organizerRoyaltyBps ?? 500);
  const maxPerWallet = Number(params.maxTicketsPerWallet ?? 4);
  if (royaltyBps > 2000) {
    throw new Error("La comisión máxima del organizador es del 20%.");
  }

  const whitelistClean = Array.isArray(params.presaleWhitelist) ? params.presaleWhitelist : [];
  const tree = whitelistClean.length > 0 ? buildMerkleTree(whitelistClean) : null;

  const newEventId = String(state.events.length + 1);
  const commemCID =
    params.commemorativeCID ||
    putSimulatedIPFS(
      JSON.stringify({
        tipo: "Coleccionable Digital Soulbound (ERC-721 Post-Evento)",
        evento: params.name.trim(),
        image: params.bannerUrl || "/assets/banners/palacio_opera.jpg",
      })
    );

  const newEvent = {
    id: newEventId,
    organizer: org.wallet,
    companyName: org.name,
    name: params.name.trim(),
    venue: params.venue.trim(),
    venueType: params.venueType || "",
    date: params.date.trim(),
    bannerUrl: params.bannerUrl || "/assets/banners/palacio_opera.jpg",
    posterCID: params.posterCID,
    termsCID: params.termsCID,
    commemorativeCID: commemCID,
    presaleStartTime,
    publicSaleStartTime,
    resaleDeadline,
    eventStartTime,
    maxMarkupPercentage: maxMarkupPct,
    organizerRoyaltyBps: royaltyBps,
    maxTicketsPerWallet: maxPerWallet,
    presaleMerkleRoot: tree ? tree.root : ethers.constants.HashZero,
    presaleWhitelist: tree ? tree.addresses : [],
    cancelled: false,
    totalSold: 0,
    escrowedRevenueEUR: "0.00",
    totalRoyaltiesPaidEUR: "0.00",
    fundsWithdrawn: false,
  };

  state.events.push(newEvent);

  tierInputs.forEach((row) => {
    const newTierId = String(state.tiers.length + 1);
    const tierMetaCID = putSimulatedIPFS(
      JSON.stringify({
        evento: newEvent.name,
        zona: row.name.trim(),
        fijadoPor: org.name,
        precioNominalEUR: Number(row.priceEUR).toFixed(2),
      })
    );
    state.tiers.push({
      id: newTierId,
      eventId: newEventId,
      name: row.name.trim(),
      priceEUR: Number(row.priceEUR).toFixed(2),
      maxResaleEUR: computeMaxResaleEUR(row.priceEUR, maxMarkupPct),
      totalSupply: Number(row.totalSupply),
      sold: 0,
      takenSeats: [],
      metadataCID: tierMetaCID,
    });
  });

  saveState(state);
  return newEvent;
}

export function demoBuyTicket(buyerAddress, eventId, tierId, requestedSeat = 0, attendeeCommitment, merkleProof = []) {
  if (!buyerAddress) throw new Error("Inicia sesión para comprar entradas.");
  const state = loadState();
  const ev = state.events.find((e) => e.id === String(eventId));
  const tier = state.tiers.find((t) => t.id === String(tierId));
  if (!ev || !tier || tier.eventId !== ev.id) throw new Error("Evento o zona no encontrados.");
  if (ev.cancelled) throw new Error("Este evento está cancelado.");

  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec < ev.presaleStartTime) throw new Error("La venta aún no ha comenzado.");
  if (nowSec >= ev.eventStartTime) throw new Error("El evento ya ha comenzado.");

  // Merkle Proof presale check
  if (nowSec < ev.publicSaleStartTime) {
    if (!ev.presaleMerkleRoot || ev.presaleMerkleRoot === ethers.constants.HashZero) {
      throw new Error("La preventa está activa pero no hay lista de acceso configurada.");
    }
    const ok = verifyMerkleProof(merkleProof, ev.presaleMerkleRoot, buyerAddress);
    if (!ok) {
      throw new Error("Tu cuenta no está incluida en la lista de preventa exclusiva de este evento.");
    }
  }

  // Max per wallet anti-hoarding check
  const buyerLower = buyerAddress.toLowerCase();
  const currentOwned = state.tickets.filter(
    (t) => t.eventId === ev.id && t.owner.toLowerCase() === buyerLower
  ).length;
  if (currentOwned >= (ev.maxTicketsPerWallet || 4)) {
    throw new Error(`Has alcanzado el máximo permitido (${ev.maxTicketsPerWallet} entradas por persona).`);
  }
  if (tier.sold >= tier.totalSupply) throw new Error("No quedan entradas disponibles en esta zona.");

  // Seat assignment on-chain
  const taken = Array.isArray(tier.takenSeats) ? tier.takenSeats : [];
  let assignedSeat = Number(requestedSeat || 0);
  if (assignedSeat === 0) {
    let candidate = 1;
    while (candidate <= tier.totalSupply && taken.includes(candidate)) {
      candidate++;
    }
    if (candidate > tier.totalSupply) throw new Error("No quedan localidades libres.");
    assignedSeat = candidate;
  } else {
    if (assignedSeat < 1 || assignedSeat > tier.totalSupply) {
      throw new Error(`La localidad debe estar entre 1 y ${tier.totalSupply}.`);
    }
    if (taken.includes(assignedSeat)) {
      throw new Error(`El asiento #${assignedSeat} ya está ocupado.`);
    }
  }

  // FP-EUR balance check & transfer
  const priceUnits = parseUnits6(tier.priceEUR);
  const buyerBal = parseUnits6(state.balancesEUR[buyerLower] || "500.00");
  if (buyerBal.lt(priceUnits)) {
    throw new Error(`Saldo insuficiente (${formatUnits6(buyerBal)} €). Añade saldo de prueba desde tu perfil.`);
  }
  state.balancesEUR[buyerLower] = formatUnits6(buyerBal.sub(priceUnits));

  taken.push(assignedSeat);
  tier.takenSeats = taken;
  tier.sold += 1;
  ev.totalSold += 1;
  ev.escrowedRevenueEUR = formatUnits6(parseUnits6(ev.escrowedRevenueEUR || "0").add(priceUnits));

  const newTicketId = String(state.tickets.length + 1);
  const newTicket = {
    id: newTicketId,
    eventId: ev.id,
    tierId: tier.id,
    seatNumber: assignedSeat,
    owner: buyerAddress,
    originalPriceEUR: tier.priceEUR,
    isUsed: false,
    isForSale: false,
    refunded: false,
    resalePriceEUR: "0.00",
    validationNonce: 0,
    attendeeCommitment: attendeeCommitment || ethers.constants.HashZero,
    cidIPFS: tier.metadataCID,
  };
  state.tickets.push(newTicket);
  saveState(state);
  return newTicket;
}

export function demoListResale(ownerAddress, ticketId, priceEUR) {
  if (!ownerAddress) throw new Error("Inicia sesión primero.");
  const state = loadState();
  const ticket = state.tickets.find((t) => t.id === String(ticketId));
  if (!ticket) throw new Error("Entrada no encontrada.");
  if (ticket.owner.toLowerCase() !== ownerAddress.toLowerCase()) throw new Error("Solo el titular puede revender.");
  const ev = state.events.find((e) => e.id === ticket.eventId);
  const tier = state.tiers.find((tr) => tr.id === ticket.tierId);
  if (ev.cancelled) throw new Error("No se puede revender tras cancelar el evento.");
  if (ticket.isUsed) throw new Error("Entrada ya utilizada.");
  if (ticket.refunded) throw new Error("Entrada ya reembolsada.");
  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec >= ev.resaleDeadline) {
    throw new Error("Reventa congelada: ya se ha superado la ventana de cierre antes de puertas.");
  }

  const prop = parseUnits6(priceEUR);
  const max = parseUnits6(tier.maxResaleEUR);
  if (prop.lte(0)) throw new Error("Precio inválido.");
  if (prop.gt(max)) {
    throw new Error(`El contrato bloquea sobreprecios: máximo ${tier.maxResaleEUR} FP-EUR (+${ev.maxMarkupPercentage}%).`);
  }

  ticket.isForSale = true;
  ticket.resalePriceEUR = formatUnits6(prop);
  saveState(state);
  return ticket;
}

export function demoCancelResale(ownerAddress, ticketId) {
  const state = loadState();
  const ticket = state.tickets.find((t) => t.id === String(ticketId));
  if (!ticket || ticket.owner.toLowerCase() !== ownerAddress.toLowerCase()) {
    throw new Error("Solo el titular puede retirar su entrada de la reventa.");
  }
  ticket.isForSale = false;
  ticket.resalePriceEUR = "0.00";
  saveState(state);
  return ticket;
}

export function demoBuyResale(buyerAddress, ticketId, newAttendeeCommitment) {
  if (!buyerAddress) throw new Error("Inicia sesión primero.");
  const state = loadState();
  const ticket = state.tickets.find((t) => t.id === String(ticketId));
  if (!ticket || !ticket.isForSale) throw new Error("Esta entrada no está en venta.");
  if (ticket.owner.toLowerCase() === buyerAddress.toLowerCase()) throw new Error("No puedes comprar tu propia entrada.");

  const ev = state.events.find((e) => e.id === ticket.eventId);
  if (ev.cancelled) throw new Error("Evento cancelado.");
  if (Math.floor(Date.now() / 1000) >= ev.resaleDeadline) {
    throw new Error("Reventa congelada antes de la apertura de puertas.");
  }

  const buyerLower = buyerAddress.toLowerCase();
  const sellerLower = ticket.owner.toLowerCase();
  const orgLower = ev.organizer.toLowerCase();

  const saleUnits = parseUnits6(ticket.resalePriceEUR);
  const buyerBal = parseUnits6(state.balancesEUR[buyerLower] || "500.00");
  if (buyerBal.lt(saleUnits)) {
    throw new Error(`Saldo FP-EUR insuficiente (${formatUnits6(buyerBal)} FP-EUR).`);
  }
  state.balancesEUR[buyerLower] = formatUnits6(buyerBal.sub(saleUnits));

  const commissionUnits = saleUnits.mul(ev.organizerRoyaltyBps).div(10000);
  const sellerProceeds = saleUnits.sub(commissionUnits);

  // Pull-Payment credits (never direct push!)
  state.pendingWithdrawalsEUR[sellerLower] = formatUnits6(
    parseUnits6(state.pendingWithdrawalsEUR[sellerLower] || "0").add(sellerProceeds)
  );
  state.pendingWithdrawalsEUR[orgLower] = formatUnits6(
    parseUnits6(state.pendingWithdrawalsEUR[orgLower] || "0").add(commissionUnits)
  );

  ticket.owner = buyerAddress;
  ticket.isForSale = false;
  ticket.resalePriceEUR = "0.00";
  ticket.validationNonce += 1;
  ticket.attendeeCommitment = newAttendeeCommitment || ethers.constants.HashZero;

  ev.totalRoyaltiesPaidEUR = formatUnits6(
    parseUnits6(ev.totalRoyaltiesPaidEUR || "0").add(commissionUnits)
  );

  saveState(state);
  return {
    ticket,
    commissionEUR: formatUnits6(commissionUnits),
    sellerProceedsEUR: formatUnits6(sellerProceeds),
  };
}

export function demoWithdrawPending(address) {
  if (!address) throw new Error("Inicia sesión primero.");
  const state = loadState();
  const key = address.toLowerCase();
  const pending = parseUnits6(state.pendingWithdrawalsEUR[key] || "0");
  if (pending.lte(0)) throw new Error("No tienes saldo pendiente por retirar.");

  const curBal = parseUnits6(state.balancesEUR[key] || "0");
  state.balancesEUR[key] = formatUnits6(curBal.add(pending));
  state.pendingWithdrawalsEUR[key] = "0.00";
  saveState(state);
  return formatUnits6(pending);
}

export async function demoSignGateChallenge(signerAddress, eventId, ticketId, nonce, deadline, contractRef) {
  const wallet = getDemoWalletForAddress(signerAddress);
  if (!wallet) {
    throw new Error("Perfil sin clave local; usa una cuenta demo preconfigurada o MetaMask.");
  }
  const domain = getGateEIP712Domain(DEFAULT_DEMO_CHAIN_ID, contractRef || DEMO_V3_CONTRACT_REF);
  const value = {
    eventId: Number(eventId),
    ticketId: Number(ticketId),
    nonce: Number(nonce),
    deadline: Number(deadline),
  };
  return wallet._signTypedData(domain, GATE_CHECK_TYPES, value);
}

function assertAuthorizedValidator(state, validatorAddress, ev) {
  const isOrg = ev.organizer.toLowerCase() === validatorAddress.toLowerCase();
  const evVal = state.eventValidators?.[ev.id]?.[validatorAddress.toLowerCase()];
  const isAssignedForEvent = Boolean(evVal && evVal.active);
  if (!isOrg && !isAssignedForEvent) {
    throw new Error(
      `Permiso denegado para Evento #${ev.id}: tu cuenta no es organizador ni validador asignado a ESTE evento.`
    );
  }
}

export function demoValidateWithSignature(validatorAddress, payload) {
  if (!validatorAddress) throw new Error("Inicia sesión como validador o empresa.");
  const state = loadState();
  const ticket = state.tickets.find((t) => t.id === String(payload.ticketId));
  if (!ticket) throw new Error("Entrada no encontrada.");
  const ev = state.events.find((e) => e.id === ticket.eventId);
  assertAuthorizedValidator(state, validatorAddress, ev);

  if (ev.cancelled) throw new Error("Evento cancelado.");
  if (ticket.isUsed) throw new Error("Entrada ya validada en puerta.");
  if (ticket.refunded) throw new Error("Entrada reembolsada.");
  if (Number(payload.nonce) !== Number(ticket.validationNonce)) {
    throw new Error("Nonce inválido o firma antigua.");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec > Number(payload.deadline)) {
    throw new Error("La firma EIP-712 ha caducado (ventana máxima de 60s agotada).");
  }

  const check = verifyGateEIP712(payload);
  if (!check.valid || check.recovered.toLowerCase() !== ticket.owner.toLowerCase()) {
    throw new Error("Firma EIP-712 inválida: el firmante no coincide con el titular real.");
  }

  ticket.isUsed = true;
  ticket.isForSale = false;
  ticket.resalePriceEUR = "0.00";
  ticket.validationNonce += 1;
  ticket.cidIPFS = ev.commemorativeCID; // Soulbound commemorative NFT transition

  if (state.fogCache?.validatedIds) {
    delete state.fogCache.validatedIds[ticket.id];
  }
  if (Array.isArray(state.fogCache?.pendingBatch)) {
    state.fogCache.pendingBatch = state.fogCache.pendingBatch.filter((b) => b.ticketId !== ticket.id);
  }

  saveState(state);
  return { ticket, txHash: `0xdemov3_${Date.now().toString(16)}` };
}

export function demoFogVerifyLocal(validatorAddress, payload) {
  const t0 = performance.now();
  if (!validatorAddress) throw new Error("Inicia sesión como personal de puerta para escanear entradas.");
  const state = loadState();
  const ticket = state.tickets.find((t) => t.id === String(payload.ticketId));
  if (!ticket) throw new Error("Entrada no encontrada.");
  const ev = state.events.find((e) => e.id === ticket.eventId);
  assertAuthorizedValidator(state, validatorAddress, ev);

  if (ev.cancelled) throw new Error("Evento cancelado.");
  if (ticket.isUsed) throw new Error("Esta entrada ya fue utilizada para entrar.");
  if (state.fogCache?.validatedIds?.[ticket.id]) {
    throw new Error(
      `Acceso bloqueado: la entrada #${ticket.id} ya entró al recinto a las ${state.fogCache.validatedIds[ticket.id].time}.`
    );
  }
  if (Number(payload.nonce) !== Number(ticket.validationNonce)) {
    throw new Error("El código de acceso ya no es válido porque se ha generado uno más reciente.");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec > Number(payload.deadline)) {
    throw new Error("El código ha caducado (máximo 60 segundos). Pide al asistente que lo renueve.");
  }

  const check = verifyGateEIP712(payload);
  if (!check.valid || check.recovered.toLowerCase() !== ticket.owner.toLowerCase()) {
    throw new Error("Código inválido: no pertenece al titular real de la entrada (posible captura de pantalla).");
  }

  const latencyMs = Math.max(0.4, Number((performance.now() - t0).toFixed(2)));
  if (!state.fogCache) state.fogCache = { validatedIds: {}, pendingBatch: [] };
  state.fogCache.validatedIds[ticket.id] = {
    time: new Date().toLocaleTimeString(),
    validator: validatorAddress,
    latencyMs,
  };
  state.fogCache.pendingBatch.push({
    ...payload,
    queuedAt: new Date().toISOString(),
    latencyMs,
  });
  saveState(state);
  return { ticket, latencyMs, batchSize: state.fogCache.pendingBatch.length };
}

export function demoFogFlushBatch(validatorAddress) {
  if (!validatorAddress) throw new Error("Inicia sesión como validador.");
  const state = loadState();
  const batch = state.fogCache?.pendingBatch || [];
  if (batch.length === 0) throw new Error("La cola Fog está vacía.");

  for (const item of batch) {
    const ticket = state.tickets.find((t) => t.id === String(item.ticketId));
    if (!ticket) continue;
    const ev = state.events.find((e) => e.id === ticket.eventId);
    assertAuthorizedValidator(state, validatorAddress, ev);
    ticket.isUsed = true;
    ticket.isForSale = false;
    ticket.resalePriceEUR = "0.00";
    ticket.validationNonce += 1;
    ticket.cidIPFS = ev.commemorativeCID;
    if (state.fogCache?.validatedIds) {
      delete state.fogCache.validatedIds[ticket.id];
    }
  }
  const count = batch.length;
  state.fogCache.pendingBatch = [];
  saveState(state);
  return { count, txHash: `0xfogbatch_${Date.now().toString(16)}` };
}

export function demoCancelEvent(organizerAddress, eventId) {
  const state = loadState();
  const ev = state.events.find((e) => e.id === String(eventId));
  if (!ev || ev.organizer.toLowerCase() !== organizerAddress.toLowerCase()) {
    throw new Error("Solo la empresa organizadora de este evento puede cancelarlo.");
  }
  if (ev.fundsWithdrawn) throw new Error("Los fondos ya fueron retirados.");
  ev.cancelled = true;
  saveState(state);
  return ev;
}

export function demoSimulateEventEnded(organizerAddress, eventId) {
  const state = loadState();
  const ev = state.events.find((e) => e.id === String(eventId));
  if (!ev || ev.organizer.toLowerCase() !== organizerAddress.toLowerCase()) {
    throw new Error("Solo el organizador de este evento puede simular el cierre temporal.");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  ev.resaleDeadline = nowSec - 120;
  ev.eventStartTime = nowSec - 60;
  saveState(state);
  return ev;
}

export function demoClaimRefund(ownerAddress, ticketId) {
  const state = loadState();
  const ticket = state.tickets.find((t) => t.id === String(ticketId));
  if (!ticket || ticket.owner.toLowerCase() !== ownerAddress.toLowerCase()) {
    throw new Error("Solo el titular actual puede reclamar la devolución nominal.");
  }
  const ev = state.events.find((e) => e.id === ticket.eventId);
  if (!ev.cancelled) throw new Error("El evento no está cancelado.");
  if (ticket.refunded || ticket.isUsed) throw new Error("Esta entrada no admite devolución.");

  const refundUnits = parseUnits6(ticket.originalPriceEUR);
  const escUnits = parseUnits6(ev.escrowedRevenueEUR || "0");
  ev.escrowedRevenueEUR = formatUnits6(escUnits.gte(refundUnits) ? escUnits.sub(refundUnits) : 0);

  const ownerKey = ownerAddress.toLowerCase();
  state.balancesEUR[ownerKey] = formatUnits6(parseUnits6(state.balancesEUR[ownerKey] || "0").add(refundUnits));

  ticket.refunded = true;
  ticket.isForSale = false;
  ticket.resalePriceEUR = "0.00";
  saveState(state);
  return ticket;
}

export function demoWithdrawFunds(organizerAddress, eventId) {
  const state = loadState();
  const ev = state.events.find((e) => e.id === String(eventId));
  if (!ev || ev.organizer.toLowerCase() !== organizerAddress.toLowerCase()) {
    throw new Error("Solo el organizador puede retirar los fondos de su evento.");
  }
  if (ev.cancelled) throw new Error("Evento cancelado: recaudación bloqueada para devoluciones.");
  if (ev.fundsWithdrawn) throw new Error("Fondos ya retirados.");
  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec < ev.eventStartTime) {
    throw new Error("Bloqueo temporal activo: no puedes retirar la taquilla hasta que comience el evento.");
  }

  const amount = ev.escrowedRevenueEUR || "0.00";
  if (parseUnits6(amount).lte(0)) throw new Error("No hay recaudación en escrow.");

  const orgKey = ev.organizer.toLowerCase();
  state.balancesEUR[orgKey] = formatUnits6(parseUnits6(state.balancesEUR[orgKey] || "0").add(parseUnits6(amount)));
  ev.fundsWithdrawn = true;
  ev.escrowedRevenueEUR = "0.00";
  saveState(state);
  return { amountEUR: amount, ev };
}
