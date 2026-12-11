const STORAGE_KEYS = {
  v2: "fairpass_v2_contract_address",
  v3: "fairpass_v3_contract_address",
  mockEur: "fairpass_v3_mock_eur_address",
  forwarder: "fairpass_v3_forwarder_address",
};

function readKey(key) {
  try {
    return window.localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function writeKey(key, val) {
  try {
    if (val && val.trim()) {
      window.localStorage.setItem(key, val.trim());
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function getStoredV2Address() {
  return readKey(STORAGE_KEYS.v2);
}

export function setStoredV2Address(addr) {
  writeKey(STORAGE_KEYS.v2, addr);
}

const DEFAULT_LOCAL_V3 = {
  ticketsV3: "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0",
  mockEur: "0x5FbDB2315678afecb367f032d93F642f64180aa3",
  forwarder: "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
};

export function getStoredV3Addresses() {
  return {
    ticketsV3: readKey(STORAGE_KEYS.v3) || DEFAULT_LOCAL_V3.ticketsV3,
    mockEur: readKey(STORAGE_KEYS.mockEur) || DEFAULT_LOCAL_V3.mockEur,
    forwarder: readKey(STORAGE_KEYS.forwarder) || DEFAULT_LOCAL_V3.forwarder,
  };
}

export function setStoredV3Addresses({ ticketsV3, mockEur, forwarder }) {
  if (ticketsV3 !== undefined) writeKey(STORAGE_KEYS.v3, ticketsV3);
  if (mockEur !== undefined) writeKey(STORAGE_KEYS.mockEur, mockEur);
  if (forwarder !== undefined) writeKey(STORAGE_KEYS.forwarder, forwarder);
}

const addresses = {
  tickets: "0xE9e00E4ccB2af27Ac2347A26Cf3fA7CfbFEEBbd5",
  ticketsV2: getStoredV2Address(),
  ticketsV3: readKey(STORAGE_KEYS.v3),
  mockEur: readKey(STORAGE_KEYS.mockEur),
  forwarder: readKey(STORAGE_KEYS.forwarder),
};

export default addresses;
