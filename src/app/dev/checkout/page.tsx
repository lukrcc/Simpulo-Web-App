import { CheckoutTester } from "@/components/dev/CheckoutTester";

/** /dev/checkout (dev only – app/dev/layout.tsx): the checkout's scenarios and Stripe's test cards. The Dev menu's "Checkout test" opens it. */
export default function CheckoutTestPage() {
  return <CheckoutTester />;
}
