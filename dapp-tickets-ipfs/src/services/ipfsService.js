import { create } from "kubo-rpc-client";
import { IPFS_API_URL, IPFS_GATEWAY } from "../config/constants";

export async function uploadBufferToIPFS(buffer, mfsName) {
  const client = create({ url: IPFS_API_URL });
  const result = await client.add(buffer);
  const cid = result.cid.toString();
  try {
    await client.files.cp(`/ipfs/${cid}`, `/${mfsName || cid}`);
  } catch {
    
  }
  return cid;
}

export async function fetchFromIPFSGateway(cid) {
  if (!cid) return "";
  try {
    const res = await fetch(`${IPFS_GATEWAY}/${cid}`);
    if (res.ok) {
      return await res.text();
    }
  } catch {
    
  }
  return "";
}
