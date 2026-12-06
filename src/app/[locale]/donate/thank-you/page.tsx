import { MessageCard } from "@/components/message-card";
import { PaymentResult } from "@/components/payment-result";

export default function ThankYouPage() {
  return (
    <main>
      <MessageCard>
        <PaymentResult />
      </MessageCard>
    </main>
  );
}
