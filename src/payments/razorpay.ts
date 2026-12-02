import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

import { coloursFor } from '@/ag/tokens';

import type { OrderResponse } from '@/api/endpoints';
import type { RazorpaySuccess } from 'react-native-razorpay';

/**
 * The Razorpay checkout sheet.
 *
 * Everything about a payment that matters is decided server-side: the amount lives in
 * `config.AMOUNTS`, the order is created by POST /api/payments/order, and the settlement only
 * happens once POST /api/payments/verify has checked the signature. This module opens the sheet
 * against an order that already exists and hands the result back — it never chooses a price, and
 * a client that lies about one gets a signature that does not verify.
 */

/** The user closed the sheet. Not a failure worth an error message. */
export class PaymentCancelled extends Error {
  constructor() {
    super('Payment cancelled');
    this.name = 'PaymentCancelled';
  }
}

/** The native module is missing — almost always Expo Go rather than a dev build. */
export class CheckoutUnavailable extends Error {
  constructor() {
    super(
      'Payments need a development build of the app — the Razorpay checkout is a native module ' +
        'and is not part of Expo Go.'
    );
    this.name = 'CheckoutUnavailable';
  }
}

/**
 * Whether the checkout can actually run here.
 *
 * Checked before the sheet is opened rather than after, so a tester on Expo Go gets a sentence
 * that explains itself instead of a red screen about an undefined native module. Web has no
 * native module at all and is a layout-checking target, not a paying one.
 */
export function isCheckoutAvailable(): boolean {
  if (Platform.OS === 'web') return false;
  // This app runs on the new architecture, where the SDK registers as a TurboModule. The old
  // check looked for a `TurboModuleRegistry` *global* — which does not exist (it is an import) —
  // so it only ever passed by accident. Ask the registry for the module itself instead, and fall
  // back to the legacy bridge for old-architecture builds.
  try {
    if (TurboModuleRegistry.get('RNRazorpayCheckout') != null) return true;
  } catch {
    // get() can throw when the registry is unavailable; the legacy lookup below still applies.
  }
  return NativeModules.RNRazorpayCheckout != null;
}

export type CheckoutPrefill = {
  name?: string;
  /** Razorpay wants a bare 10-digit or +91-prefixed number; ours are stored E.164. */
  contact?: string;
  email?: string;
};

/**
 * Opens checkout for an order the server already created.
 *
 * Rejects with `PaymentCancelled` when the sheet is dismissed, so a caller can tell "changed
 * their mind" apart from "the card was declined" and say nothing in the first case.
 */
export async function openCheckout(
  order: OrderResponse,
  description: string,
  prefill: CheckoutPrefill = {}
): Promise<RazorpaySuccess> {
  if (!isCheckoutAvailable()) throw new CheckoutUnavailable();

  // Imported lazily: requiring the module at file scope would throw on web and in Expo Go at
  // import time, taking down screens that never intended to take a payment.
  const RazorpayCheckout = (await import('react-native-razorpay')).default;

  try {
    return await RazorpayCheckout.open({
      key: order.key_id,
      // From the order, never from a screen. The server rejects a mismatch anyway, but sending
      // the right number means the sheet shows the guest what they will actually be charged.
      amount: order.order.amount,
      currency: order.order.currency || 'INR',
      name: 'aangan',
      description,
      order_id: order.order.id,
      prefill,
      // The person's own theme colour (saved by src/ag/ThemeProvider under 'aangan-theme'), light set.
      theme: { color: coloursFor(await AsyncStorage.getItem('aangan-theme').catch(() => null), 'light').r },
    });
  } catch (err) {
    const code = (err as { code?: number })?.code;
    // 0 is Razorpay's "payment cancelled by user".
    if (code === 0) throw new PaymentCancelled();
    const description = (err as { description?: string })?.description;
    throw new Error(description || 'The payment could not be completed.');
  }
}
