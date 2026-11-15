import React, { useEffect, useState } from "react";
import "./App.css";
import { create } from "kubo-rpc-client";
import { ethers } from "ethers";
import { Buffer } from "buffer";

import logo from "./ethereumLogo.png";
import { addresses, abis } from "./contracts";

const ZERO_ADDRESS =
  "0x0000000000000000000000000000000000000000000000000000000000000000";
const SEPOLIA_RPC = "https://ethereum-sepolia-rpc.publicnode.com";
const DEFAULT_USER_ADDRESS = "0xf48a4a07bcB1a4ABda1db50AC56E882386C1725d";

const defaultProvider = window.ethereum
  ? new ethers.providers.Web3Provider(window.ethereum)
  : new ethers.providers.JsonRpcProvider(SEPOLIA_RPC);

const ipfsContract = new ethers.Contract(
  addresses.ipfs,
  abis.ipfs,
  defaultProvider
);

async function readCurrentUserFile() {
  const userAddress = window.ethereum
    ? await defaultProvider.getSigner().getAddress()
    : DEFAULT_USER_ADDRESS;
  const result = await ipfsContract.userFiles(userAddress);
  console.log({ result });
  return result;
}

function App() {
  const [ipfsHash, setIpfsHash] = useState("");
  const [connected, setConnected] = useState(false);
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState("");

  async function connectWallet() {
    if (!window.ethereum) {
      setStatus("No se detectó MetaMask en este navegador.");
      return;
    }
    try {
      await window.ethereum.request({ method: "eth_requestAccounts" });
      setConnected(true);
      setStatus("");
      const storedFile = await readCurrentUserFile();
      if (storedFile && storedFile !== ZERO_ADDRESS) {
        setIpfsHash(storedFile);
      }
    } catch (err) {
      setStatus(`No se pudo conectar MetaMask: ${err.message}`);
    }
  }

  useEffect(() => {
    async function init() {
      try {
        if (window.ethereum) {
          const accounts = await window.ethereum.request({ method: "eth_accounts" });
          if (accounts && accounts.length > 0) {
            setConnected(true);
          } else {
            await window.ethereum.request({ method: "eth_requestAccounts" });
            setConnected(true);
          }
        }
        const storedFile = await readCurrentUserFile();
        if (storedFile && storedFile !== ZERO_ADDRESS) {
          setIpfsHash(storedFile);
        }
      } catch (err) {
        console.log("Aviso al leer contrato:", err.message);
      }
    }
    init();
  }, []);

  async function setFileIPFS(hash) {
    if (!window.ethereum) {
      throw new Error("Conecta MetaMask para enviar la transacción a Sepolia.");
    }
    await window.ethereum.request({ method: "eth_requestAccounts" });
    setConnected(true);
    const provider = new ethers.providers.Web3Provider(window.ethereum);
    const ipfsWithSigner = ipfsContract.connect(provider.getSigner());
    console.log("TX contract");
    setStatus("Enviando hash CID al contrato en Sepolia...");
    const tx = await ipfsWithSigner.setFileIPFS(hash);
    console.log({ tx });
    await tx.wait(1);
    setIpfsHash(hash);
    setStatus(`Archivo guardado en IPFS y registrado en Sepolia (Tx: ${tx.hash})`);
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setStatus("Selecciona primero un archivo.");
      return;
    }
    try {
      setStatus("Subiendo archivo al nodo local de IPFS...");
      
      const client = create({ url: "http://127.0.0.1:5001" });
      
      const result = await client.add(file);
      
      try {
        await client.files.cp(`/ipfs/${result.cid}`, `/${result.cid}`);
      } catch (cpErr) {
        console.log("El archivo ya existía en MFS:", cpErr.message);
      }
      console.log(result.cid);
      
      await setFileIPFS(result.cid.toString());
    } catch (error) {
      console.log(error.message);
      setStatus(`Error: ${error.message}`);
    }
  };

  const retrieveFile = (e) => {
    const data = e.target.files[0];
    if (!data) return;
    const reader = new window.FileReader();
    reader.readAsArrayBuffer(data);
    reader.onloadend = () => {
      const buf = Buffer.from(reader.result);
      console.log("Buffer data: ", buf);
      setFile(buf);
    };
    e.preventDefault();
  };

  return (
    <div className="App">
      <header className="App-header">
        <img src={logo} className="App-logo" alt="Ethereum logo" />
        <p>Upload a file to store it on IPFS and save the hash on Ethereum.</p>
        <form className="form" onSubmit={handleSubmit}>
          <input type="file" name="data" onChange={retrieveFile} />
          <button type="submit" className="btn">
            Upload
          </button>
        </form>

        {status && <p className="status-msg">{status}</p>}

        <div className="info-box">
          <div>
            <strong>Contrato IpfsStorage (Sepolia):</strong>{" "}
            <code>{addresses.ipfs}</code>
          </div>
          <div>
            <strong>Estado MetaMask:</strong>{" "}
            {connected ? (
              "Conectado"
            ) : (
              <>
                Modo lectura (Sepolia RPC){" "}
                <button type="button" className="btn" onClick={connectWallet}>
                  Conectar MetaMask
                </button>
              </>
            )}
          </div>
          {ipfsHash && (
            <>
              <div>
                <strong>Último CID guardado en Ethereum:</strong>{" "}
                <code>{ipfsHash}</code>
              </div>
              <div>
                <strong>Ver archivo en nodo local IPFS:</strong>{" "}
                <a
                  href={`http://127.0.0.1:8080/ipfs/${ipfsHash}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  http:
                </a>
              </div>
            </>
          )}
        </div>
      </header>
    </div>
  );
}

export default App;
