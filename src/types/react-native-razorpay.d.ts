/**
 * Types for react-native-razorpay, which ships JavaScript with no bundled declarations.
 *
 * Only the surface this app uses is declared. Narrower than the SDK on purpose: an `any` here
 * would hide a typo in the options object, and the options object is what decides how much money
 * is asked for and against which order.
 */
declare module 'react-native-razorpay' {
  export type RazorpayOptions = {
    /** Publishable key id, from POST /api/payments/order. Never the secret. */
    key: string;
    /** Paise. Must match the order the server created. */
    amount: number;
    currency: string;
    name: string;
    description?: string;
    image?: string;
    /** The Razorpay order id the server created. Checkout is bound to it. */
    order_id: string;
    prefill?: { name?: string; email?: string; contact?: string };
    theme?: { color?: string };
    notes?: Record<string, string>;
  };

  /** What Razorpay hands back on success — the three fields /payments/verify signs over. */
  export type RazorpaySuccess = {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  };

  /** A rejection from `open`. `code` 0 is the user dismissing the sheet. */
  export type RazorpayError = {
    code: number;
    description: string;
  };

  const RazorpayCheckout: {
    open(options: RazorpayOptions): Promise<RazorpaySuccess>;
  };

  export default RazorpayCheckout;
}
