// Public interface of the donations module.
export {
  checkoutSchema,
  CheckoutRejected,
  normalizeEmail,
  startCheckout,
} from "./checkout";
export { expirePendingDonations } from "./expire";
export { coverFeeCents } from "./fees";
export { donorCount } from "./stats";
export {
  annualStatement,
  CALENDARS,
  campaignName,
  formatGiftDate,
  giftsInYear,
  giftsOf,
  giftYears,
  ownGift,
  toCalendar,
  totalOf,
  yearLabel,
  type Calendar,
  type Gift,
} from "./history";
export {
  buildReceipt,
  sendReceipt,
  sendReceiptCopy,
  unsentReceiptIds,
} from "./receipt";
export { closeReceiptBrowser } from "./receipt-pdf";
export { stripe, stripeGateway } from "./stripe";
export { handleStripeEvent, pruneProcessedEvents } from "./webhook";
