import { handleStripeEvent, stripe } from "@/modules/donations";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook not configured", { status: 503 });

  // The signature covers the exact bytes, so read the body as text.
  const payload = await request.text();
  let event;
  try {
    event = await stripe().webhooks.constructEventAsync(
      payload,
      request.headers.get("stripe-signature") ?? "",
      secret,
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  try {
    return Response.json({ result: await handleStripeEvent(event) });
  } catch (error) {
    // A non-2xx answer makes Stripe deliver the event again.
    console.error(`Stripe event ${event.id} failed`, error);
    return new Response("Processing failed", { status: 500 });
  }
}
