// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract TicketSystemIPFS {
    error OnlyOrganizerAllowed();
    error OnlyTicketOwnerAllowed();
    error SoldOut();
    error IncorrectPayment(uint256 expected, uint256 provided);
    error TicketDoesNotExist(uint256 ticketId);
    error TicketNotForSale(uint256 ticketId);
    error TicketAlreadyUsed(uint256 ticketId);
    error CannotBuyOwnTicket();
    error PriceExceedsMaxLimit(uint256 proposedPrice, uint256 maxAllowed);
    error InvalidPrice();
    error EmptyCID();
    error TransferFailed();
    error NoFundsToWithdraw();

    struct Ticket {
        uint256 id;
        address owner;
        bool isUsed;
        bool isForSale;
        uint256 resalePrice;
        string cidIPFS;
    }

    string public eventName;
    string public eventPosterCID;
    address public immutable organizer;
    uint256 public immutable ticketPrice;
    uint256 public immutable maxMarkupPercentage;
    uint256 public immutable maxResalePrice;
    uint256 public immutable totalTickets;

    uint256 public ticketsSold;
    mapping(uint256 => Ticket) public tickets;
    mapping(address => string) public userFiles;

    event EventPosterUpdated(string newCidIPFS);
    event FileStoredIPFS(address indexed user, string cidIPFS);
    event TicketPurchased(uint256 indexed ticketId, address indexed buyer, uint256 price, string cidIPFS);
    event TicketListedForResale(uint256 indexed ticketId, address indexed seller, uint256 resalePrice);
    event ResaleCancelled(uint256 indexed ticketId, address indexed seller);
    event ResaleTicketSold(uint256 indexed ticketId, address indexed previousOwner, address indexed newOwner, uint256 price, string newCidIPFS);
    event TicketValidated(uint256 indexed ticketId, address indexed attendee);
    event FundsWithdrawn(address indexed organizer, uint256 amount);

    modifier onlyOrganizer() {
        if (msg.sender != organizer) revert OnlyOrganizerAllowed();
        _;
    }

    modifier onlyTicketOwner(uint256 _ticketId) {
        if (_ticketId == 0 || _ticketId > ticketsSold) revert TicketDoesNotExist(_ticketId);
        if (tickets[_ticketId].owner != msg.sender) revert OnlyTicketOwnerAllowed();
        _;
    }

    constructor(
        string memory _eventName,
        string memory _eventPosterCID,
        uint256 _totalTickets,
        uint256 _ticketPrice,
        uint256 _maxMarkupPercentage
    ) {
        if (_totalTickets == 0 || _ticketPrice == 0) revert InvalidPrice();
        if (bytes(_eventPosterCID).length == 0) revert EmptyCID();

        eventName = _eventName;
        eventPosterCID = _eventPosterCID;
        organizer = msg.sender;
        totalTickets = _totalTickets;
        ticketPrice = _ticketPrice;
        maxMarkupPercentage = _maxMarkupPercentage;
        maxResalePrice = _ticketPrice + ((_ticketPrice * _maxMarkupPercentage) / 100);
    }

    
    function setFileIPFS(string memory file) external {
        if (bytes(file).length == 0) revert EmptyCID();
        userFiles[msg.sender] = file;
        emit FileStoredIPFS(msg.sender, file);
    }

    function setEventPosterIPFS(string memory _cid) external onlyOrganizer {
        if (bytes(_cid).length == 0) revert EmptyCID();
        eventPosterCID = _cid;
        emit EventPosterUpdated(_cid);
    }

    function buyTicket(string memory _cidIPFS) external payable returns (uint256 ticketId) {
        if (ticketsSold >= totalTickets) revert SoldOut();
        if (msg.value != ticketPrice) revert IncorrectPayment(ticketPrice, msg.value);
        if (bytes(_cidIPFS).length == 0) revert EmptyCID();

        unchecked {
            ticketId = ++ticketsSold;
        }

        tickets[ticketId] = Ticket({
            id: ticketId,
            owner: msg.sender,
            isUsed: false,
            isForSale: false,
            resalePrice: 0,
            cidIPFS: _cidIPFS
        });

        userFiles[msg.sender] = _cidIPFS;

        emit TicketPurchased(ticketId, msg.sender, ticketPrice, _cidIPFS);
    }

    function listTicketForResale(uint256 _ticketId, uint256 _price) external onlyTicketOwner(_ticketId) {
        Ticket storage ticket = tickets[_ticketId];

        if (ticket.isUsed) revert TicketAlreadyUsed(_ticketId);
        if (_price == 0) revert InvalidPrice();
        if (_price > maxResalePrice) revert PriceExceedsMaxLimit(_price, maxResalePrice);

        ticket.isForSale = true;
        ticket.resalePrice = _price;

        emit TicketListedForResale(_ticketId, msg.sender, _price);
    }

    function cancelResale(uint256 _ticketId) external onlyTicketOwner(_ticketId) {
        Ticket storage ticket = tickets[_ticketId];
        if (!ticket.isForSale) revert TicketNotForSale(_ticketId);

        ticket.isForSale = false;
        ticket.resalePrice = 0;

        emit ResaleCancelled(_ticketId, msg.sender);
    }

    function buyResaleTicket(uint256 _ticketId, string memory _newCidIPFS) external payable {
        if (_ticketId == 0 || _ticketId > ticketsSold) revert TicketDoesNotExist(_ticketId);
        if (bytes(_newCidIPFS).length == 0) revert EmptyCID();

        Ticket storage ticket = tickets[_ticketId];

        if (!ticket.isForSale) revert TicketNotForSale(_ticketId);
        if (ticket.isUsed) revert TicketAlreadyUsed(_ticketId);
        if (msg.sender == ticket.owner) revert CannotBuyOwnTicket();
        if (msg.value != ticket.resalePrice) revert IncorrectPayment(ticket.resalePrice, msg.value);

        address previousOwner = ticket.owner;
        uint256 salePrice = ticket.resalePrice;

        ticket.owner = msg.sender;
        ticket.isForSale = false;
        ticket.resalePrice = 0;
        ticket.cidIPFS = _newCidIPFS;
        userFiles[msg.sender] = _newCidIPFS;

        (bool sent, ) = payable(previousOwner).call{value: salePrice}("");
        if (!sent) revert TransferFailed();

        emit ResaleTicketSold(_ticketId, previousOwner, msg.sender, salePrice, _newCidIPFS);
    }

    function validateAccess(uint256 _ticketId) external onlyOrganizer {
        if (_ticketId == 0 || _ticketId > ticketsSold) revert TicketDoesNotExist(_ticketId);

        Ticket storage ticket = tickets[_ticketId];
        if (ticket.isUsed) revert TicketAlreadyUsed(_ticketId);

        ticket.isUsed = true;
        if (ticket.isForSale) {
            ticket.isForSale = false;
            ticket.resalePrice = 0;
        }

        emit TicketValidated(_ticketId, ticket.owner);
    }

    function withdraw() external onlyOrganizer {
        uint256 contractBalance = address(this).balance;
        if (contractBalance == 0) revert NoFundsToWithdraw();

        (bool success, ) = payable(organizer).call{value: contractBalance}("");
        if (!success) revert TransferFailed();

        emit FundsWithdrawn(organizer, contractBalance);
    }

    function getTicket(uint256 _ticketId) external view returns (Ticket memory) {
        if (_ticketId == 0 || _ticketId > ticketsSold) revert TicketDoesNotExist(_ticketId);
        return tickets[_ticketId];
    }

    function getAllTickets() external view returns (Ticket[] memory) {
        Ticket[] memory lista = new Ticket[](ticketsSold);
        for (uint256 i = 0; i < ticketsSold; i++) {
            lista[i] = tickets[i + 1];
        }
        return lista;
    }

    function getAvailableInitialTickets() external view returns (uint256) {
        return totalTickets - ticketsSold;
    }
}
