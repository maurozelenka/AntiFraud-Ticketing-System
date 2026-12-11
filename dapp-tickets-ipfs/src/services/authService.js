import { ethers } from "ethers";

const USERS_KEY = "fairpass_auth_users_v1";
const SESSION_KEY = "fairpass_auth_session_v2";
const UNLOCKED_PK_KEY = "fairpass_unlocked_pks_v1";

const DEMO_EMAIL_ADDRESSES = {
  "empresa@fairpass.es": new ethers.Wallet(
    "0x1111111111111111111111111111111111111111111111111111111111111111"
  ).address,
  "ana@fairpass.es": new ethers.Wallet(
    "0x2222222222222222222222222222222222222222222222222222222222222222"
  ).address,
  "usuario1@fairpass.es": new ethers.Wallet(
    "0x3333333333333333333333333333333333333333333333333333333333333333"
  ).address,
  "usuario2@fairpass.es": new ethers.Wallet(
    "0x4444444444444444444444444444444444444444444444444444444444444444"
  ).address,
};

function readUsersMap() {
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeUsersMap(map) {
  window.localStorage.setItem(USERS_KEY, JSON.stringify(map));
}

function readUnlockedPks() {
  try {
    const raw = window.sessionStorage.getItem(UNLOCKED_PK_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function storeUnlockedPk(address, privateKey) {
  try {
    const map = readUnlockedPks();
    map[address.toLowerCase()] = privateKey;
    window.sessionStorage.setItem(UNLOCKED_PK_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function hashPassword(emailLower, password, salt) {
  return ethers.utils.keccak256(
    ethers.utils.toUtf8Bytes(`FairPassAuth|${emailLower}|${password}|${salt}`)
  );
}

function deriveKeyMask(emailLower, password, salt) {
  return ethers.utils.keccak256(
    ethers.utils.toUtf8Bytes(`FairPassKeyMask|${emailLower}|${password}|${salt}`)
  );
}

function xorHex32(hexA, hexB) {
  const bytesA = ethers.utils.arrayify(hexA);
  const bytesB = ethers.utils.arrayify(hexB);
  if (bytesA.length !== 32 || bytesB.length !== 32) {
    throw new Error("Error interno al cifrar la clave de usuario.");
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    out[i] = bytesA[i] ^ bytesB[i];
  }
  return ethers.utils.hexlify(out);
}

export function getSavedSession() {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setSavedSession(sessionObj) {
  try {
    if (sessionObj) {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearSavedSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.sessionStorage.removeItem(UNLOCKED_PK_KEY);
  } catch {
    // ignore
  }
}

export function registerUserWithEmail({
  name,
  email,
  password,
  role = "buyer",
  companyDesc = "",
}) {
  const cleanName = String(name || "").trim();
  const emailLower = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "");

  if (!cleanName) {
    throw new Error("Introduce tu nombre para crear la cuenta.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
    throw new Error("Introduce un correo electrónico válido.");
  }
  if (cleanPassword.length < 6) {
    throw new Error("La contraseña debe tener al menos 6 caracteres.");
  }
  if (!["buyer", "organizer", "validator"].includes(role)) {
    throw new Error("Selecciona un tipo de cuenta válido.");
  }

  const users = readUsersMap();
  if (users[emailLower] || DEMO_EMAIL_ADDRESSES[emailLower]) {
    throw new Error("Ya existe una cuenta con ese correo electrónico.");
  }

  const salt = ethers.utils.hexlify(ethers.utils.randomBytes(16));
  const wallet = ethers.Wallet.createRandom();
  const passwordHash = hashPassword(emailLower, cleanPassword, salt);
  const keyMask = deriveKeyMask(emailLower, cleanPassword, salt);
  const encryptedPk = xorHex32(wallet.privateKey, keyMask);

  const user = {
    id: `u_${Date.now().toString(36)}`,
    name: cleanName,
    email: emailLower,
    role,
    companyDesc: String(companyDesc || "").trim(),
    address: wallet.address,
    salt,
    passwordHash,
    encryptedPk,
    createdAt: new Date().toISOString(),
  };

  users[emailLower] = user;
  writeUsersMap(users);
  storeUnlockedPk(wallet.address, wallet.privateKey);
  setSavedSession({
    email: user.email,
    name: user.name,
    role: user.role,
    address: user.address,
    authMethod: "email",
  });

  return { user, wallet };
}

export function loginUserWithEmail({ email, password }) {
  const emailLower = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "");
  if (!emailLower || !cleanPassword) {
    throw new Error("Introduce tu correo electrónico y contraseña.");
  }

  const users = readUsersMap();
  const record = users[emailLower];
  if (!record) {
    throw new Error("Correo electrónico o contraseña incorrectos.");
  }

  const computedHash = hashPassword(emailLower, cleanPassword, record.salt);
  if (computedHash !== record.passwordHash) {
    throw new Error("Correo electrónico o contraseña incorrectos.");
  }

  const keyMask = deriveKeyMask(emailLower, cleanPassword, record.salt);
  const decryptedPk = xorHex32(record.encryptedPk, keyMask);
  const unlockedWallet = new ethers.Wallet(decryptedPk);
  if (unlockedWallet.address.toLowerCase() !== record.address.toLowerCase()) {
    throw new Error("No se pudo desbloquear la cuenta de forma segura.");
  }

  storeUnlockedPk(record.address, decryptedPk);
  setSavedSession({
    email: record.email,
    name: record.name,
    role: record.role,
    address: record.address,
    authMethod: "email",
  });

  return { user: record };
}

export function getUnlockedWalletForAddress(address) {
  if (!address) return null;
  const map = readUnlockedPks();
  const pk = map[address.toLowerCase()];
  if (!pk) return null;
  try {
    return new ethers.Wallet(pk);
  } catch {
    return null;
  }
}

export function listRegisteredUsers() {
  const users = readUsersMap();
  return Object.values(users).map((u) => ({
    email: u.email,
    name: u.name,
    role: u.role,
    address: u.address,
    companyDesc: u.companyDesc || "",
  }));
}

export function resolveEmailOrAddress(input) {
  const trimmed = String(input || "").trim();
  if (!trimmed) return null;
  if (ethers.utils.isAddress(trimmed)) {
    return ethers.utils.getAddress(trimmed);
  }
  const lower = trimmed.toLowerCase();
  if (DEMO_EMAIL_ADDRESSES[lower]) {
    return DEMO_EMAIL_ADDRESSES[lower];
  }
  const users = readUsersMap();
  if (users[lower]?.address) {
    return users[lower].address;
  }
  return null;
}
