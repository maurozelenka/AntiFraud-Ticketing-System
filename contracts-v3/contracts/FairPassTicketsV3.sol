// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Context} from "@openzeppelin/contracts/utils/Context.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import {ERC2771Context} from "@openzeppelin/contracts/metatx/ERC2771Context.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title FairPassTicketsV3
 * @notice Plataforma antifraude multi-evento (ERC-721 + EIP-712 + Merkle Presale + Pull-Payment +
 *         Fog Batching + Soulbound Collectible + Stablecoin ERC-20 + ERC-2771 Meta-Tx).
 * @dev Política de reembolso explícita ante cancelación: el titular actual reclama mediante
 *      pull-payment (`claimRefund`) el valor nominal oficial (`originalPrice`) custodiado en el
 *      escrow del `eventId`. El sobreprecio de hasta +10% en mercado secundario fue liquidado
 *      al vendedor previo en `pendingWithdrawals` y no permanece en el escrow del evento.
 */
contract FairPassTicketsV3 is ERC721, EIP712, ERC2771Context, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // =========================================================================
    // CUSTOM ERRORS
    // =========================================================================
    error OnlyPlatformAdmin();
    error OnlyRegisteredOrganizer();
    error OnlyEventOrganizer();
    error OnlyAuthorizedValidator();
    error OnlyTicketOwner();
    error EmptyString();
    error InvalidAddress();
    error InvalidConfig();
    error InvalidSchedule();
    error EventDoesNotExist(uint256 eventId);
    error TierDoesNotExist(uint256 tierId);
    error TicketDoesNotExist(uint256 ticketId);
    error EventIsCancelled(uint256 eventId);
    error EventNotCancelled(uint256 eventId);
    error SaleNotStarted(uint64 startTime, uint256 currentTime);
    error EventAlreadyStarted(uint64 eventStartTime, uint256 currentTime);
    error EventNotEndedYet(uint64 eventStartTime, uint256 currentTime);
    error ResaleFrozen(uint64 resaleDeadline, uint256 currentTime);
    error NotInPresaleWhitelist();
    error WalletLimitExceeded(uint16 maxPerWallet);
    error TierSoldOut(uint256 tierId);
    error SeatOutOfRange(uint32 seat, uint32 maxSeat);
    error SeatAlreadyTaken(uint32 seat);
    error DirectTransferDisabled();
    error TicketAlreadyUsed(uint256 ticketId);
    error TicketAlreadyRefunded(uint256 ticketId);
    error TicketNotForSale(uint256 ticketId);
    error CannotBuyOwnTicket();
    error PriceExceedsMaxLimit(uint96 proposedPrice, uint96 maxAllowed);
    error SignatureExpired(uint256 deadline, uint256 currentTime);
    error DeadlineTooFar(uint256 deadline, uint256 maxAllowedDeadline);
    error InvalidNonce(uint32 expected, uint32 provided);
    error InvalidSignature();
    error FundsAlreadyWithdrawn();
    error NoFundsToWithdraw();
    error EmptyBatch();

    // =========================================================================
    // STRUCTS (2-SLOT PACKED TICKET + STRUCTURED VIEWS)
    // =========================================================================
    struct BuyerProfile {
        string displayName;
        bool registered;
        uint64 registeredAt;
    }

    struct OrganizerCompany {
        address wallet;
        string name;
        string metadataCID;
        bool active;
    }

    struct EventInfo {
        address organizer;
        uint64 presaleStartTime;
        uint64 publicSaleStartTime;
        uint64 resaleDeadline;
        uint64 eventStartTime;
        uint16 maxMarkupPercentage;
        uint16 organizerRoyaltyBps; // e.g. 500 = 5%
        uint16 maxTicketsPerWallet;
        bool cancelled;
        bool fundsWithdrawn;
        uint32 tierCount;
        uint32 totalSold;
        uint96 escrowedRevenue;
        uint96 totalRoyaltiesAccrued;
        bytes32 presaleMerkleRoot;
        string name;
        string venue;
        string dateLabel;
        string posterCID;
        string termsCID;
        string commemorativeCID;
    }

    struct CreateEventParams {
        string name;
        string venue;
        string dateLabel;
        string posterCID;
        string termsCID;
        string commemorativeCID;
        uint64 presaleStartTime;
        uint64 publicSaleStartTime;
        uint64 resaleDeadline;
        uint64 eventStartTime;
        uint16 maxMarkupPercentage;
        uint16 organizerRoyaltyBps;
        uint16 maxTicketsPerWallet;
        bytes32 presaleMerkleRoot;
    }

    struct TicketTier {
        uint32 eventId;
        uint32 totalSupply;
        uint32 sold;
        uint96 price;
        uint96 maxResalePrice;
        string name;
        string metadataCID;
    }

    /// @dev Exactamente 2 slots de 32 bytes por ticket (sin id redundante ni string por ticket)
    struct TicketData {
        // Slot 0: 20 + 4 + 4 + 4 = 32 bytes
        address owner;
        uint32 eventId;
        uint32 tierId;
        uint32 seatNumber;
        // Slot 1: 12 + 12 + 4 + 1 + 1 + 1 + 1 = 32 bytes
        uint96 originalPrice;
        uint96 resalePrice;
        uint32 validationNonce;
        bool isUsed;
        bool isForSale;
        bool refunded;
        uint8 flags;
    }

    struct GateValidationInput {
        uint256 ticketId;
        uint32 nonce;
        uint256 deadline;
        bytes signature;
    }

    struct EventView {
        uint256 id;
        address organizer;
        uint64 presaleStartTime;
        uint64 publicSaleStartTime;
        uint64 resaleDeadline;
        uint64 eventStartTime;
        uint16 maxMarkupPercentage;
        uint16 organizerRoyaltyBps;
        uint16 maxTicketsPerWallet;
        bool cancelled;
        bool fundsWithdrawn;
        uint32 tierCount;
        uint32 totalSold;
        uint96 escrowedRevenue;
        uint96 totalRoyaltiesAccrued;
        bytes32 presaleMerkleRoot;
        string name;
        string venue;
        string dateLabel;
        string posterCID;
        string termsCID;
        string commemorativeCID;
    }

    struct TierView {
        uint256 id;
        uint32 eventId;
        uint32 totalSupply;
        uint32 sold;
        uint96 price;
        uint96 maxResalePrice;
        string name;
        string metadataCID;
    }

    struct TicketView {
        uint256 id;
        address owner;
        uint32 eventId;
        uint32 tierId;
        uint32 seatNumber;
        uint96 originalPrice;
        uint96 resalePrice;
        uint32 validationNonce;
        bool isUsed;
        bool isForSale;
        bool refunded;
        bytes32 attendeeCommitment;
    }

    struct ValidatorView {
        address validator;
        string label;
        bool active;
    }

    // =========================================================================
    // CONSTANTS & STATE
    // =========================================================================
    bytes32 public constant GATE_CHECK_TYPEHASH =
        keccak256("GateCheck(uint256 eventId,uint256 ticketId,uint256 nonce,uint256 deadline)");

    uint16 public constant MAX_ROYALTY_BPS = 2000; // 20% máx
    uint256 public constant MAX_GATE_WINDOW = 120; // Ventana en vivo máx 120s (estándar 30-60s)
    uint256 public constant MAX_FOG_BATCH_DELAY = 900; // 15 min ventana máx para sincronización Fog batch

    IERC20 public immutable paymentToken;
    address public immutable platformAdmin;

    uint256 public eventCount;
    uint256 public tierCount;
    uint256 public ticketCount;

    bool private _internalTransferInProgress;

    mapping(address => BuyerProfile) public buyers;
    mapping(address => OrganizerCompany) public organizers;

    mapping(uint256 => EventInfo) public events;
    mapping(uint256 => TicketTier) private tiers;
    mapping(uint256 => uint256[]) private eventTierIds;

    // Validadores autorizados POR EVENTO
    mapping(uint256 => mapping(address => bool)) public eventValidators;
    mapping(uint256 => mapping(address => string)) private eventValidatorLabels;
    mapping(uint256 => address[]) private eventValidatorList;

    // Control de aforo, acaparamiento y localidades on-chain
    mapping(uint256 => mapping(address => uint16)) public boughtPerEvent;
    mapping(uint256 => mapping(uint32 => bool)) public tierSeatTaken;
    mapping(uint256 => uint32) private tierNextAutoSeat;

    // Tickets (2 slots) + compromiso cifrado/salted del asistente opcional
    mapping(uint256 => TicketData) public tickets;
    mapping(uint256 => bytes32) public attendeeCommitments;

    // Pull-Payment global para liquidación de reventas y comisiones
    mapping(address => uint256) public pendingWithdrawals;

    // =========================================================================
    // EVENTS
    // =========================================================================
    event BuyerRegistered(address indexed buyer, string displayName);
    event OrganizerRegistered(address indexed organizer, string companyName, string metadataCID);
    event OrganizerStatusUpdated(address indexed organizer, bool active);
    event EventValidatorUpdated(uint256 indexed eventId, address indexed validator, string label, bool authorized);
    event EventCreated(uint256 indexed eventId, address indexed organizer, string name, bytes32 presaleMerkleRoot);
    event TierAdded(uint256 indexed eventId, uint256 indexed tierId, string name, uint96 price, uint32 supply, string metadataCID);
    event TicketPurchased(
        uint256 indexed ticketId,
        uint256 indexed eventId,
        uint256 indexed tierId,
        address buyer,
        uint32 seatNumber,
        uint96 price,
        bytes32 attendeeCommitment
    );
    event TicketListedForResale(uint256 indexed ticketId, address indexed seller, uint96 resalePrice);
    event ResaleCancelled(uint256 indexed ticketId, address indexed seller);
    event ResaleTicketSold(
        uint256 indexed ticketId,
        address indexed previousOwner,
        address indexed newOwner,
        uint96 salePrice,
        uint96 organizerCommission
    );
    event PendingFundsWithdrawn(address indexed beneficiary, uint256 amount);
    event TicketValidated(uint256 indexed ticketId, uint256 indexed eventId, address indexed validator, address attendee);
    event FogBatchSettled(address indexed validator, uint256 count);
    event EventCancelled(uint256 indexed eventId, address indexed organizer);
    event RefundClaimed(uint256 indexed ticketId, uint256 indexed eventId, address indexed owner, uint96 nominalRefund);
    event EventFundsWithdrawn(uint256 indexed eventId, address indexed organizer, uint96 amount);

    // =========================================================================
    // MODIFIERS (SINGLE INTERNAL CHECKS FOR BYTECODE SIZE EFFICIENCY)
    // =========================================================================
    modifier onlyRegisteredOrganizer() {
        _checkRegisteredOrganizer();
        _;
    }

    modifier onlyEventOrganizer(uint256 _eventId) {
        _checkEventOrganizer(_eventId);
        _;
    }

    modifier onlyTicketOwner(uint256 _ticketId) {
        _checkTicketOwner(_ticketId);
        _;
    }

    function _checkRegisteredOrganizer() internal view {
        if (!organizers[_msgSender()].active) revert OnlyRegisteredOrganizer();
    }

    function _checkEventOrganizer(uint256 _eventId) internal view {
        if (_eventId == 0 || _eventId > eventCount) revert EventDoesNotExist(_eventId);
        if (events[_eventId].organizer != _msgSender()) revert OnlyEventOrganizer();
    }

    function _checkTicketOwner(uint256 _ticketId) internal view {
        if (_ticketId == 0 || _ticketId > ticketCount) revert TicketDoesNotExist(_ticketId);
        if (tickets[_ticketId].owner != _msgSender()) revert OnlyTicketOwner();
    }

    // =========================================================================
    // CONSTRUCTOR
    // =========================================================================
    constructor(address _paymentToken, address _trustedForwarder)
        ERC721("FairPass Ticket", "FPASS")
        EIP712("FairPassTicketsV3", "3")
        ERC2771Context(_trustedForwarder)
    {
        if (_paymentToken == address(0)) revert InvalidAddress();
        paymentToken = IERC20(_paymentToken);
        platformAdmin = _msgSender();
    }

    // =========================================================================
    // ERC-2771 META-TRANSACTION CONTEXT OVERRIDES
    // =========================================================================
    function _msgSender() internal view override(Context, ERC2771Context) returns (address) {
        return ERC2771Context._msgSender();
    }

    function _msgData() internal view override(Context, ERC2771Context) returns (bytes calldata) {
        return ERC2771Context._msgData();
    }

    function _contextSuffixLength() internal view override(Context, ERC2771Context) returns (uint256) {
        return ERC2771Context._contextSuffixLength();
    }

    // =========================================================================
    // ERC-721 ANTI-BYPASS TRANSFER GUARD & SOULBOUND POST-EVENT URI
    // =========================================================================
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        // Solo se permite mint (from == 0), burn (to == 0) o transferencia controlada vía buyResaleTicket
        if (from != address(0) && to != address(0) && !_internalTransferInProgress) {
            revert DirectTransferDisabled();
        }
        return super._update(to, tokenId, auth);
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        TicketData memory t = tickets[tokenId];
        if (t.isUsed) {
            // Coleccionable digital intransferible con metadatos conmemorativos post-evento
            return string.concat("ipfs://", events[t.eventId].commemorativeCID);
        }
        return string.concat("ipfs://", tiers[t.tierId].metadataCID);
    }

    // =========================================================================
    // ROLE MANAGEMENT (PER-EVENT VALIDATORS)
    // =========================================================================
    function registerBuyer(string calldata _displayName) external {
        if (bytes(_displayName).length == 0) revert EmptyString();
        address caller = _msgSender();
        buyers[caller] = BuyerProfile({
            displayName: _displayName,
            registered: true,
            registeredAt: uint64(block.timestamp)
        });
        emit BuyerRegistered(caller, _displayName);
    }

    function registerOrganizer(string calldata _name, string calldata _metadataCID) external {
        if (bytes(_name).length == 0) revert EmptyString();
        address caller = _msgSender();
        organizers[caller] = OrganizerCompany({
            wallet: caller,
            name: _name,
            metadataCID: _metadataCID,
            active: true
        });
        emit OrganizerRegistered(caller, _name, _metadataCID);
    }

    function setOrganizerActive(address _organizer, bool _active) external {
        if (_msgSender() != platformAdmin) revert OnlyPlatformAdmin();
        if (_organizer == address(0)) revert InvalidAddress();
        organizers[_organizer].active = _active;
        emit OrganizerStatusUpdated(_organizer, _active);
    }

    function setEventValidator(
        uint256 _eventId,
        address _validator,
        string calldata _label,
        bool _authorized
    ) external onlyEventOrganizer(_eventId) {
        if (_validator == address(0)) revert InvalidAddress();
        if (bytes(_label).length == 0) revert EmptyString();

        if (bytes(eventValidatorLabels[_eventId][_validator]).length == 0) {
            eventValidatorList[_eventId].push(_validator);
        }
        eventValidators[_eventId][_validator] = _authorized;
        eventValidatorLabels[_eventId][_validator] = _label;

        emit EventValidatorUpdated(_eventId, _validator, _label, _authorized);
    }

    // =========================================================================
    // MULTI-EVENT CREATION & ORGANIZER-FIXED ZONE METADATA
    // =========================================================================
    function createEvent(
        CreateEventParams calldata _params,
        string[] calldata _tierNames,
        uint96[] calldata _tierPrices,
        uint32[] calldata _tierSupplies,
        string[] calldata _tierMetadataCIDs
    ) external onlyRegisteredOrganizer returns (uint256 newEventId) {
        if (
            bytes(_params.name).length == 0 ||
            bytes(_params.venue).length == 0 ||
            bytes(_params.dateLabel).length == 0 ||
            bytes(_params.posterCID).length == 0 ||
            bytes(_params.termsCID).length == 0 ||
            bytes(_params.commemorativeCID).length == 0
        ) revert EmptyString();

        if (
            _params.presaleStartTime > _params.publicSaleStartTime ||
            _params.publicSaleStartTime >= _params.resaleDeadline ||
            _params.resaleDeadline > _params.eventStartTime
        ) revert InvalidSchedule();

        if (
            _params.organizerRoyaltyBps > MAX_ROYALTY_BPS ||
            _params.maxTicketsPerWallet == 0 ||
            _tierNames.length == 0 ||
            _tierNames.length != _tierPrices.length ||
            _tierNames.length != _tierSupplies.length ||
            _tierNames.length != _tierMetadataCIDs.length
        ) revert InvalidConfig();

        address caller = _msgSender();
        unchecked {
            newEventId = ++eventCount;
        }

        events[newEventId] = EventInfo({
            organizer: caller,
            presaleStartTime: _params.presaleStartTime,
            publicSaleStartTime: _params.publicSaleStartTime,
            resaleDeadline: _params.resaleDeadline,
            eventStartTime: _params.eventStartTime,
            maxMarkupPercentage: _params.maxMarkupPercentage,
            organizerRoyaltyBps: _params.organizerRoyaltyBps,
            maxTicketsPerWallet: _params.maxTicketsPerWallet,
            cancelled: false,
            fundsWithdrawn: false,
            tierCount: 0,
            totalSold: 0,
            escrowedRevenue: 0,
            totalRoyaltiesAccrued: 0,
            presaleMerkleRoot: _params.presaleMerkleRoot,
            name: _params.name,
            venue: _params.venue,
            dateLabel: _params.dateLabel,
            posterCID: _params.posterCID,
            termsCID: _params.termsCID,
            commemorativeCID: _params.commemorativeCID
        });

        emit EventCreated(newEventId, caller, _params.name, _params.presaleMerkleRoot);

        for (uint256 i = 0; i < _tierNames.length; i++) {
            _addTier(
                newEventId,
                _tierNames[i],
                _tierPrices[i],
                _tierSupplies[i],
                _tierMetadataCIDs[i],
                _params.maxMarkupPercentage
            );
        }
    }

    function _requireActiveEvent(uint256 _eventId, EventInfo storage _ev) internal view {
        if (_ev.cancelled) revert EventIsCancelled(_eventId);
    }

    function addTicketTier(
        uint256 _eventId,
        string calldata _name,
        uint96 _price,
        uint32 _supply,
        string calldata _metadataCID
    ) external onlyEventOrganizer(_eventId) {
        EventInfo storage ev = events[_eventId];
        if (ev.cancelled) revert EventIsCancelled(_eventId);
        _addTier(_eventId, _name, _price, _supply, _metadataCID, ev.maxMarkupPercentage);
    }

    function _addTier(
        uint256 _eventId,
        string calldata _name,
        uint96 _price,
        uint32 _supply,
        string calldata _metadataCID,
        uint16 _maxMarkupPercentage
    ) internal {
        if (bytes(_name).length == 0 || bytes(_metadataCID).length == 0) revert EmptyString();
        if (_price == 0 || _supply == 0) revert InvalidConfig();

        uint256 newTierId;
        unchecked {
            newTierId = ++tierCount;
        }

        uint96 maxResale = _price + uint96((uint256(_price) * uint256(_maxMarkupPercentage)) / 100);

        tiers[newTierId] = TicketTier({
            eventId: uint32(_eventId),
            totalSupply: _supply,
            sold: 0,
            price: _price,
            maxResalePrice: maxResale,
            name: _name,
            metadataCID: _metadataCID
        });

        tierNextAutoSeat[newTierId] = 1;
        eventTierIds[_eventId].push(newTierId);
        events[_eventId].tierCount += 1;

        emit TierAdded(_eventId, newTierId, _name, _price, _supply, _metadataCID);
    }

    // =========================================================================
    // PRIMARY SALE (MERKLE PRESALE + ANTI-HOARDING + ON-CHAIN SEAT + MOCK-EUR)
    // =========================================================================
    function buyTicket(
        uint256 _eventId,
        uint256 _tierId,
        uint32 _requestedSeat,
        bytes32 _attendeeCommitment,
        bytes32[] calldata _merkleProof
    ) external nonReentrant returns (uint256 newTicketId) {
        if (_eventId == 0 || _eventId > eventCount) revert EventDoesNotExist(_eventId);
        if (_tierId == 0 || _tierId > tierCount) revert TierDoesNotExist(_tierId);

        EventInfo storage ev = events[_eventId];
        TicketTier storage tier = tiers[_tierId];

        if (tier.eventId != _eventId) revert TierDoesNotExist(_tierId);
        if (ev.cancelled) revert EventIsCancelled(_eventId);
        if (block.timestamp < ev.presaleStartTime) {
            revert SaleNotStarted(ev.presaleStartTime, block.timestamp);
        }
        if (block.timestamp >= ev.eventStartTime) {
            revert EventAlreadyStarted(ev.eventStartTime, block.timestamp);
        }

        address buyer = _msgSender();

        // Fase de preventa exclusiva mediante Merkle Proof (sin guardar listas blancas on-chain)
        if (block.timestamp < ev.publicSaleStartTime) {
            if (ev.presaleMerkleRoot == bytes32(0)) revert NotInPresaleWhitelist();
            bytes32 leaf = keccak256(abi.encodePacked(buyer));
            if (!MerkleProof.verifyCalldata(_merkleProof, ev.presaleMerkleRoot, leaf)) {
                revert NotInPresaleWhitelist();
            }
        }

        // Límite anti-acaparamiento por cartera
        uint16 currentWalletCount = boughtPerEvent[_eventId][buyer];
        if (currentWalletCount >= ev.maxTicketsPerWallet) {
            revert WalletLimitExceeded(ev.maxTicketsPerWallet);
        }
        if (tier.sold >= tier.totalSupply) revert TierSoldOut(_tierId);

        // Asignación o reserva verificada de localidad on-chain
        uint32 assignedSeat = _requestedSeat;
        if (assignedSeat == 0) {
            uint32 candidate = tierNextAutoSeat[_tierId];
            while (candidate <= tier.totalSupply && tierSeatTaken[_tierId][candidate]) {
                unchecked {
                    candidate++;
                }
            }
            if (candidate > tier.totalSupply) revert TierSoldOut(_tierId);
            assignedSeat = candidate;
            tierNextAutoSeat[_tierId] = candidate + 1;
        } else {
            if (assignedSeat > tier.totalSupply) {
                revert SeatOutOfRange(assignedSeat, tier.totalSupply);
            }
            if (tierSeatTaken[_tierId][assignedSeat]) {
                revert SeatAlreadyTaken(assignedSeat);
            }
        }

        tierSeatTaken[_tierId][assignedSeat] = true;
        boughtPerEvent[_eventId][buyer] = currentWalletCount + 1;
        tier.sold += 1;
        ev.totalSold += 1;
        ev.escrowedRevenue += tier.price;

        unchecked {
            newTicketId = ++ticketCount;
        }

        tickets[newTicketId] = TicketData({
            owner: buyer,
            eventId: uint32(_eventId),
            tierId: uint32(_tierId),
            seatNumber: assignedSeat,
            originalPrice: tier.price,
            resalePrice: 0,
            validationNonce: 0,
            isUsed: false,
            isForSale: false,
            refunded: false,
            flags: 0
        });

        if (_attendeeCommitment != bytes32(0)) {
            attendeeCommitments[newTicketId] = _attendeeCommitment;
        }

        paymentToken.safeTransferFrom(buyer, address(this), tier.price);
        _safeMint(buyer, newTicketId);

        emit TicketPurchased(
            newTicketId,
            _eventId,
            _tierId,
            buyer,
            assignedSeat,
            tier.price,
            _attendeeCommitment
        );
    }

    // =========================================================================
    // SECONDARY RESALE (+10% CAP + DEADLINE FREEZE + PULL-PAYMENT ESCROW)
    // =========================================================================
    function listTicketForResale(uint256 _ticketId, uint96 _price) external onlyTicketOwner(_ticketId) {
        TicketData storage ticket = tickets[_ticketId];
        EventInfo storage ev = events[ticket.eventId];
        TicketTier storage tier = tiers[ticket.tierId];

        if (ev.cancelled) revert EventIsCancelled(ticket.eventId);
        if (ticket.isUsed) revert TicketAlreadyUsed(_ticketId);
        if (ticket.refunded) revert TicketAlreadyRefunded(_ticketId);
        if (block.timestamp >= ev.resaleDeadline) {
            revert ResaleFrozen(ev.resaleDeadline, block.timestamp);
        }
        if (_price == 0) revert InvalidConfig();
        if (_price > tier.maxResalePrice) {
            revert PriceExceedsMaxLimit(_price, tier.maxResalePrice);
        }

        ticket.isForSale = true;
        ticket.resalePrice = _price;

        emit TicketListedForResale(_ticketId, _msgSender(), _price);
    }

    function cancelResale(uint256 _ticketId) external onlyTicketOwner(_ticketId) {
        TicketData storage ticket = tickets[_ticketId];
        if (!ticket.isForSale) revert TicketNotForSale(_ticketId);

        ticket.isForSale = false;
        ticket.resalePrice = 0;

        emit ResaleCancelled(_ticketId, _msgSender());
    }

    function buyResaleTicket(uint256 _ticketId, bytes32 _newAttendeeCommitment) external nonReentrant {
        if (_ticketId == 0 || _ticketId > ticketCount) revert TicketDoesNotExist(_ticketId);

        TicketData storage ticket = tickets[_ticketId];
        EventInfo storage ev = events[ticket.eventId];

        if (ev.cancelled) revert EventIsCancelled(ticket.eventId);
        if (!ticket.isForSale) revert TicketNotForSale(_ticketId);
        if (ticket.isUsed) revert TicketAlreadyUsed(_ticketId);
        if (ticket.refunded) revert TicketAlreadyRefunded(_ticketId);
        if (block.timestamp >= ev.resaleDeadline) {
            revert ResaleFrozen(ev.resaleDeadline, block.timestamp);
        }

        address buyer = _msgSender();
        address previousOwner = ticket.owner;
        if (buyer == previousOwner) revert CannotBuyOwnTicket();

        uint96 salePrice = ticket.resalePrice;
        uint96 commission = uint96((uint256(salePrice) * uint256(ev.organizerRoyaltyBps)) / 10000);
        uint96 sellerProceeds = salePrice - commission;

        ticket.owner = buyer;
        ticket.isForSale = false;
        ticket.resalePrice = 0;
        ticket.validationNonce += 1;
        ev.totalRoyaltiesAccrued += commission;

        if (_newAttendeeCommitment != bytes32(0)) {
            attendeeCommitments[_ticketId] = _newAttendeeCommitment;
        } else {
            delete attendeeCommitments[_ticketId];
        }

        // Cobro en FP-EUR hacia el contrato y acreditación Pull-Payment (evita DoS de push)
        paymentToken.safeTransferFrom(buyer, address(this), salePrice);
        pendingWithdrawals[previousOwner] += sellerProceeds;
        if (commission > 0) {
            pendingWithdrawals[ev.organizer] += commission;
        }

        _internalTransferInProgress = true;
        _transfer(previousOwner, buyer, _ticketId);
        _internalTransferInProgress = false;

        emit ResaleTicketSold(_ticketId, previousOwner, buyer, salePrice, commission);
    }

    function withdrawPendingFunds() external nonReentrant {
        address caller = _msgSender();
        uint256 amount = pendingWithdrawals[caller];
        if (amount == 0) revert NoFundsToWithdraw();

        pendingWithdrawals[caller] = 0;
        paymentToken.safeTransfer(caller, amount);

        emit PendingFundsWithdrawn(caller, amount);
    }

    // =========================================================================
    // EIP-712 GATE VALIDATION & FOG BATCHING
    // =========================================================================
    function validateAccessWithSignature(
        uint256 _ticketId,
        uint32 _nonce,
        uint256 _deadline,
        bytes calldata _signature
    ) external {
        _validateSingle(_msgSender(), _ticketId, _nonce, _deadline, _signature, false);
    }

    function validateAccessBatch(GateValidationInput[] calldata _batch) external {
        if (_batch.length == 0) revert EmptyBatch();
        address validator = _msgSender();
        for (uint256 i = 0; i < _batch.length; i++) {
            _validateSingle(
                validator,
                _batch[i].ticketId,
                _batch[i].nonce,
                _batch[i].deadline,
                _batch[i].signature,
                true
            );
        }
        emit FogBatchSettled(validator, _batch.length);
    }

    function _validateSingle(
        address _validator,
        uint256 _ticketId,
        uint32 _nonce,
        uint256 _deadline,
        bytes calldata _signature,
        bool _isFogBatch
    ) internal {
        if (_ticketId == 0 || _ticketId > ticketCount) revert TicketDoesNotExist(_ticketId);

        TicketData storage ticket = tickets[_ticketId];
        EventInfo storage ev = events[ticket.eventId];

        if (_validator != ev.organizer && !eventValidators[ticket.eventId][_validator]) {
            revert OnlyAuthorizedValidator();
        }
        if (ev.cancelled) revert EventIsCancelled(ticket.eventId);
        if (ticket.isUsed) revert TicketAlreadyUsed(_ticketId);
        if (ticket.refunded) revert TicketAlreadyRefunded(_ticketId);
        if (_nonce != ticket.validationNonce) revert InvalidNonce(ticket.validationNonce, _nonce);

        if (_isFogBatch) {
            if (block.timestamp > _deadline + MAX_FOG_BATCH_DELAY) {
                revert SignatureExpired(_deadline + MAX_FOG_BATCH_DELAY, block.timestamp);
            }
        } else {
            if (block.timestamp > _deadline) {
                revert SignatureExpired(_deadline, block.timestamp);
            }
            if (_deadline > block.timestamp + MAX_GATE_WINDOW) {
                revert DeadlineTooFar(_deadline, block.timestamp + MAX_GATE_WINDOW);
            }
        }

        bytes32 structHash = keccak256(
            abi.encode(
                GATE_CHECK_TYPEHASH,
                uint256(ticket.eventId),
                _ticketId,
                uint256(_nonce),
                _deadline
            )
        );
        bytes32 digest = _hashTypedDataV4(structHash);
        address recovered = ECDSA.recover(digest, _signature);
        if (recovered == address(0) || recovered != ticket.owner) revert InvalidSignature();

        ticket.isUsed = true;
        ticket.validationNonce += 1;
        if (ticket.isForSale) {
            ticket.isForSale = false;
            ticket.resalePrice = 0;
        }

        emit TicketValidated(_ticketId, ticket.eventId, _validator, ticket.owner);
    }

    // =========================================================================
    // CANCELLATION, NOMINAL REFUND & TIME-LOCKED ORGANIZER WITHDRAWAL
    // =========================================================================
    function cancelEvent(uint256 _eventId) external onlyEventOrganizer(_eventId) {
        EventInfo storage ev = events[_eventId];
        if (ev.cancelled) revert EventIsCancelled(_eventId);
        if (ev.fundsWithdrawn) revert FundsAlreadyWithdrawn();

        ev.cancelled = true;
        emit EventCancelled(_eventId, _msgSender());
    }

    function claimRefund(uint256 _ticketId) external nonReentrant onlyTicketOwner(_ticketId) {
        TicketData storage ticket = tickets[_ticketId];
        EventInfo storage ev = events[ticket.eventId];

        if (!ev.cancelled) revert EventNotCancelled(ticket.eventId);
        if (ticket.refunded) revert TicketAlreadyRefunded(_ticketId);
        if (ticket.isUsed) revert TicketAlreadyUsed(_ticketId);

        // Reembolso por el valor nominal oficial custodiado para ese eventId
        uint96 nominalRefund = ticket.originalPrice;
        address recipient = _msgSender();

        ticket.refunded = true;
        ticket.isForSale = false;
        ticket.resalePrice = 0;
        ev.escrowedRevenue -= nominalRefund;

        paymentToken.safeTransfer(recipient, nominalRefund);

        emit RefundClaimed(_ticketId, ticket.eventId, recipient, nominalRefund);
    }

    function withdrawEventFunds(uint256 _eventId) external nonReentrant onlyEventOrganizer(_eventId) {
        EventInfo storage ev = events[_eventId];
        if (ev.cancelled) revert EventIsCancelled(_eventId);
        if (ev.fundsWithdrawn) revert FundsAlreadyWithdrawn();
        if (block.timestamp < ev.eventStartTime) {
            revert EventNotEndedYet(ev.eventStartTime, block.timestamp);
        }
        if (ev.escrowedRevenue == 0) revert NoFundsToWithdraw();

        uint96 amount = ev.escrowedRevenue;
        ev.fundsWithdrawn = true;
        ev.escrowedRevenue = 0;

        paymentToken.safeTransfer(ev.organizer, amount);

        emit EventFundsWithdrawn(_eventId, ev.organizer, amount);
    }

    // =========================================================================
    // PAGINATED READ HELPERS (GAS-SAFE FOR LARGE EVENTS)
    // =========================================================================
    function getEventsPaginated(uint256 _offset, uint256 _limit)
        external
        view
        returns (EventView[] memory items, uint256 total)
    {
        total = eventCount;
        if (_offset >= total || _limit == 0) {
            return (new EventView[](0), total);
        }
        uint256 end = _offset + _limit;
        if (end > total) end = total;
        uint256 size = end - _offset;

        items = new EventView[](size);
        for (uint256 i = 0; i < size; i++) {
            uint256 id = _offset + i + 1;
            EventInfo storage ev = events[id];
            items[i] = EventView({
                id: id,
                organizer: ev.organizer,
                presaleStartTime: ev.presaleStartTime,
                publicSaleStartTime: ev.publicSaleStartTime,
                resaleDeadline: ev.resaleDeadline,
                eventStartTime: ev.eventStartTime,
                maxMarkupPercentage: ev.maxMarkupPercentage,
                organizerRoyaltyBps: ev.organizerRoyaltyBps,
                maxTicketsPerWallet: ev.maxTicketsPerWallet,
                cancelled: ev.cancelled,
                fundsWithdrawn: ev.fundsWithdrawn,
                tierCount: ev.tierCount,
                totalSold: ev.totalSold,
                escrowedRevenue: ev.escrowedRevenue,
                totalRoyaltiesAccrued: ev.totalRoyaltiesAccrued,
                presaleMerkleRoot: ev.presaleMerkleRoot,
                name: ev.name,
                venue: ev.venue,
                dateLabel: ev.dateLabel,
                posterCID: ev.posterCID,
                termsCID: ev.termsCID,
                commemorativeCID: ev.commemorativeCID
            });
        }
    }

    function getEventTiers(uint256 _eventId) external view returns (TierView[] memory items) {
        uint256[] storage ids = eventTierIds[_eventId];
        items = new TierView[](ids.length);
        for (uint256 i = 0; i < ids.length; i++) {
            uint256 id = ids[i];
            TicketTier storage t = tiers[id];
            items[i] = TierView({
                id: id,
                eventId: t.eventId,
                totalSupply: t.totalSupply,
                sold: t.sold,
                price: t.price,
                maxResalePrice: t.maxResalePrice,
                name: t.name,
                metadataCID: t.metadataCID
            });
        }
    }

    function getTicketsPaginated(uint256 _offset, uint256 _limit)
        external
        view
        returns (TicketView[] memory items, uint256 total)
    {
        total = ticketCount;
        if (_offset >= total || _limit == 0) {
            return (new TicketView[](0), total);
        }
        uint256 end = _offset + _limit;
        if (end > total) end = total;
        uint256 size = end - _offset;

        items = new TicketView[](size);
        for (uint256 i = 0; i < size; i++) {
            uint256 id = _offset + i + 1;
            TicketData storage t = tickets[id];
            items[i] = TicketView({
                id: id,
                owner: t.owner,
                eventId: t.eventId,
                tierId: t.tierId,
                seatNumber: t.seatNumber,
                originalPrice: t.originalPrice,
                resalePrice: t.resalePrice,
                validationNonce: t.validationNonce,
                isUsed: t.isUsed,
                isForSale: t.isForSale,
                refunded: t.refunded,
                attendeeCommitment: attendeeCommitments[id]
            });
        }
    }

    function getEventValidators(uint256 _eventId) external view returns (ValidatorView[] memory items) {
        address[] storage addrs = eventValidatorList[_eventId];
        items = new ValidatorView[](addrs.length);
        for (uint256 i = 0; i < addrs.length; i++) {
            address val = addrs[i];
            items[i] = ValidatorView({
                validator: val,
                label: eventValidatorLabels[_eventId][val],
                active: eventValidators[_eventId][val]
            });
        }
    }
}
