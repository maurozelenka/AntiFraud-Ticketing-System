import { create } from "kubo-rpc-client";
import { ethers } from "ethers";
import { IPFS_API_URL, IPFS_GATEWAY } from "../config/constants";

const SIM_IPFS_KEY = "fairpass_ipfs_store";

function loadSimStore() {
  try {
    const raw = window.localStorage.getItem(SIM_IPFS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveSimStore(store) {
  try {
    window.localStorage.setItem(SIM_IPFS_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

export function isSimulatedCid(cid) {
  return typeof cid === "string" && cid.startsWith("QmSim");
}

export function putSimulatedIPFS(textContent) {
  const hash = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(textContent)).slice(2, 40);
  const cid = `QmSim${hash}`;
  const store = loadSimStore();
  store[cid] = textContent;
  saveSimStore(store);
  return cid;
}

export function getSimulatedIPFS(cid) {
  const store = loadSimStore();
  return store[cid] || "";
}

export async function uploadBufferToIPFS(buffer, mfsName) {
  const textContent = typeof buffer === "string" ? buffer : buffer.toString("utf8");
  try {
    const client = create({ url: IPFS_API_URL, timeout: 2500 });
    const result = await client.add(buffer);
    const cid = result.cid.toString();
    try {
      await client.files.cp(`/ipfs/${cid}`, `/${mfsName || cid}`);
    } catch {
      // MFS copy is optional
    }
    return cid;
  } catch {
    // Fallback to local simulated IPFS store when Kubo daemon is not running
    return putSimulatedIPFS(textContent);
  }
}

export async function uploadJsonToIPFS(obj, mfsName) {
  const text = JSON.stringify(obj, null, 2);
  return uploadBufferToIPFS(text, mfsName);
}

export async function fetchFromIPFSGateway(cid) {
  if (!cid) return "";
  if (isSimulatedCid(cid)) {
    return getSimulatedIPFS(cid);
  }
  try {
    const res = await fetch(`${IPFS_GATEWAY}/${cid}`);
    if (res.ok) {
      return await res.text();
    }
  } catch {
    // fallback to simulated store
  }
  return getSimulatedIPFS(cid);
}
