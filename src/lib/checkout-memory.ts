// Remembers the checkout in this tab, across the trip to Stripe and back.
const KEY = "checkout";

type Checkout = { id: string; details: string };

export function loadCheckout(): Checkout | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}

export function saveCheckout(checkout: Checkout | null) {
  try {
    if (checkout) sessionStorage.setItem(KEY, JSON.stringify(checkout));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage is blocked: a retry just starts a new donation.
  }
}
