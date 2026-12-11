// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/**
 * @title MockEUR
 * @notice Stablecoin ERC-20 de prueba (6 decimales) para evitar la volatilidad de ETH en taquilla,
 *         reventa con tope +10% y reembolsos nominales en FairPass V3.
 */
contract MockEUR is ERC20, ERC20Permit {
    error FaucetCapExceeded(uint256 requested, uint256 maxPerCall);

    uint256 public constant MAX_FAUCET_AMOUNT = 1_000 * 10 ** 6; // 1000.00 FP-EUR por petición

    constructor() ERC20("FairPass Euro", "FP-EUR") ERC20Permit("FairPass Euro") {
        _mint(msg.sender, 100_000 * 10 ** 6);
    }

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function faucet(uint256 amount) external {
        if (amount == 0 || amount > MAX_FAUCET_AMOUNT) {
            revert FaucetCapExceeded(amount, MAX_FAUCET_AMOUNT);
        }
        _mint(msg.sender, amount);
    }
}
