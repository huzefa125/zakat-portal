"use client";

import { useEffect } from "react";
import { saveCheckout } from "@/lib/checkout-memory";

/**
 * Rendered on the page Stripe sends a donor back to. Shows nothing: it only
 * forgets the finished checkout, so the next gift, even of the same amount,
 * is a new donation. The webhook is what confirms payment.
 */
export function PaymentResult() {
  useEffect(() => saveCheckout(null), []);
  return null;
}
