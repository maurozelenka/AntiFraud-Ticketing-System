import ticketSystemAbi from "./abis/TicketSystemIPFS.json";
import ticketSystemMultiEventAbi from "./abis/TicketSystemMultiEventIPFS.json";
import fairPassTicketsV3Abi from "./abis/FairPassTicketsV3.json";
import mockEurAbi from "./abis/MockEUR.json";
import forwarderAbi from "./abis/FairPassForwarder.json";

const abis = {
  tickets: ticketSystemAbi,
  ticketsV2: ticketSystemMultiEventAbi,
  ticketsV3: fairPassTicketsV3Abi,
  mockEur: mockEurAbi,
  forwarder: forwarderAbi,
};

export default abis;
