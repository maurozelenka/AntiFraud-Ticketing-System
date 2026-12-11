# FairPass: Sistema Antifraude de Entradas sobre Ethereum

**FairPass** es una aplicación descentralizada (DApp) de venta, reventa regulada y control de acceso de entradas construida sobre **Ethereum**, **IPFS** y validación local **Fog**.

---

## Vista previa de la aplicación (Landing Page, MetaMask, Reventa y QR dinámico)

![Vista previa de FairPass](docs/media/fairpass_web_preview.gif)

[Ver vídeo completo en HD con música (32 s, sin locución)](docs/media/fairpass_web_demo.mp4)

---

## Características principales

- **Unicidad real por asiento (`1:1`)**: cada entrada está ligada a un asiento único y se empaqueta en exactamente **64 bytes** (`2` slots EVM) para minimizar costes de gas.
- **Bloqueo de reventa externa y tope `+10 %`**: las transferencias directas fuera del contrato (`_update`) están deshabilitadas. La reventa oficial limita el sobreprecio máximo al `+10 %`, reparte automáticamente `95 %` al vendedor y `5 %` al organizador mediante *pull-payment* y anula el QR del titular anterior (`validationNonce`).
- **Custodia por evento y reembolso `100 %`**: la recaudación en `FP-EUR` queda retenida en el contrato hasta el inicio del evento. Ante cancelación, cada asistente reclama automáticamente el `100 %` del precio oficial.
- **Acceso dual sin fricción**: soporte nativo para **MetaMask** y acceso por correo electrónico mediante reenviador sin gas (**ERC-2771**).
- **Control en puerta en `5,3 ms` (Nodo Fog)**: código QR dinámico con caducidad de `60 s`, verificación local instantánea anti-doble escaneo y liquidación por lotes hacia Ethereum.
- **Privacidad por diseño (`0 % PII`)**: ningún dato personal se escribe en la red pública. Los metadatos del evento se almacenan en **IPFS**.

---

## Estructura del repositorio

```text
AntiFraud-Ticketing-System/
├── contracts-v3/          # Contratos inteligentes (Solidity 0.8.28 + OpenZeppelin 5 + Hardhat)
│   ├── contracts/         # FairPassTicketsV3.sol, MockEUR.sol, FairPassForwarder.sol
│   ├── test/              # Batería completa de 10 pruebas de integración
│   └── scripts/           # Despliegue y población de eventos de prueba
├── dapp-tickets-ipfs/     # Aplicación web (React + Ethers.js v6)
│   ├── public/            # Activos estáticos
│   └── src/               # Catálogo, mapa de butacas, MetaMask, reventa, escáner Fog y panel organizador
└── docs/media/            # Vista previa animada y clip demo de la web
```

---

## Puesta en marcha rápida

### 1. Contratos inteligentes y pruebas (Hardhat)

```bash
cd contracts-v3
npm install
npx hardhat test
```

Para levantar la red local de Ethereum y desplegar los contratos:

```bash
npx hardhat node
# En otra terminal:
npx hardhat run scripts/deploy.js --network localhost
```

### 2. Aplicación web (React)

```bash
cd dapp-tickets-ipfs
npm install
npm start
```

La aplicación quedará disponible en `http://localhost:3000`.
