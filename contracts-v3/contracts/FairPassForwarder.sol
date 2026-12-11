// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC2771Forwarder} from "@openzeppelin/contracts/metatx/ERC2771Forwarder.sol";

/**
 * @title FairPassForwarder
 * @notice Minimal ERC-2771 Trusted Forwarder para permitir meta-transacciones gasless
 *         (sin necesidad de poseer ETH en Sepolia para interactuar con FairPassTicketsV3).
 */
contract FairPassForwarder is ERC2771Forwarder {
    constructor() ERC2771Forwarder("FairPassForwarder") {}
}
