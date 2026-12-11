import { ethers } from "ethers";

function leafForAddress(address) {
  const checksum = ethers.utils.getAddress(address);
  return ethers.utils.keccak256(checksum);
}

function hashPair(a, b) {
  return a.toLowerCase() <= b.toLowerCase()
    ? ethers.utils.keccak256(ethers.utils.hexConcat([a, b]))
    : ethers.utils.keccak256(ethers.utils.hexConcat([b, a]));
}

export function buildMerkleTree(rawAddresses = []) {
  const unique = [];
  const seen = new Set();
  for (const raw of rawAddresses) {
    try {
      const addr = ethers.utils.getAddress(String(raw).trim());
      if (!seen.has(addr.toLowerCase())) {
        seen.add(addr.toLowerCase());
        unique.push(addr);
      }
    } catch {
      // skip invalid addresses
    }
  }

  if (unique.length === 0) {
    return { root: ethers.constants.HashZero, addresses: [], layers: [] };
  }

  const leaves = unique.map(leafForAddress);
  const layers = [leaves];

  while (layers[layers.length - 1].length > 1) {
    const prev = layers[layers.length - 1];
    const next = [];
    for (let i = 0; i < prev.length; i += 2) {
      if (i + 1 < prev.length) {
        next.push(hashPair(prev[i], prev[i + 1]));
      } else {
        next.push(prev[i]);
      }
    }
    layers.push(next);
  }

  return {
    root: layers[layers.length - 1][0],
    addresses: unique,
    layers,
  };
}

export function getMerkleProof(rawAddresses = [], targetAddress) {
  if (!targetAddress) return [];
  let checksum;
  try {
    checksum = ethers.utils.getAddress(targetAddress);
  } catch {
    return [];
  }

  const tree = buildMerkleTree(rawAddresses);
  if (!tree.layers.length) return [];

  const targetLeaf = leafForAddress(checksum);
  let idx = tree.layers[0].findIndex((l) => l === targetLeaf);
  if (idx === -1) return [];

  const proof = [];
  for (let i = 0; i < tree.layers.length - 1; i++) {
    const layer = tree.layers[i];
    const pairIdx = idx % 2 === 0 ? idx + 1 : idx - 1;
    if (pairIdx < layer.length) {
      proof.push(layer[pairIdx]);
    }
    idx = Math.floor(idx / 2);
  }
  return proof;
}

export function verifyMerkleProof(proof = [], root, targetAddress) {
  if (!root || root === ethers.constants.HashZero || !targetAddress) return false;
  try {
    let computed = leafForAddress(targetAddress);
    for (const item of proof) {
      computed = hashPair(computed, item);
    }
    return computed.toLowerCase() === root.toLowerCase();
  } catch {
    return false;
  }
}
