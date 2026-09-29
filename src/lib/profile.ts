/**
 * Small, pure rules behind the profile screen, kept out of the component so they can be tested.
 */

/**
 * The login screen stores `'Guest'` when a new user skips the name field, so the server holds a
 * placeholder rather than nothing. That placeholder is not their name: the profile asks for one
 * instead of greeting them as "Guest".
 */
export function hasRealName(name: string | null | undefined): boolean {
  const trimmed = (name ?? '').trim();
  return trimmed.length > 0 && trimmed.toLowerCase() !== 'guest';
}

/**
 * A phone number with only the last three digits showing: `+91 ••••• ••067`.
 *
 * The profile sits on a phone people hand to each other, so the full number is kept for the
 * screens where it is actually needed. An Indian number keeps its +91; anything else shows only
 * the masked subscriber part.
 */
export function maskPhone(raw: string | null | undefined): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (digits.length < 4) return raw ?? '';
  const indian = digits.length === 12 && digits.startsWith('91');
  const subscriber = indian ? digits.slice(2) : digits;
  const tail = subscriber.slice(-3);
  const hidden = subscriber.length - 3;
  // Grouped like a written Indian mobile number: five, then the rest.
  const dots = '•'.repeat(hidden);
  const masked = hidden > 5 ? `${dots.slice(0, 5)} ${dots.slice(5)}${tail}` : `${dots}${tail}`;
  return indian ? `+91 ${masked}` : masked;
}

export type CompletionItem = 'phone' | 'name' | 'photo' | 'email';

/**
 * How complete the profile is. The phone counts as done for any signed-in account, because
 * signing in is itself the WhatsApp OTP verification.
 */
export function profileCompletion(user: {
  name: string;
  avatar?: string | null;
  email?: string | null;
}): { done: number; total: number; missing: Exclude<CompletionItem, 'phone'>[] } {
  const missing: Exclude<CompletionItem, 'phone'>[] = [];
  if (!hasRealName(user.name)) missing.push('name');
  if (!user.avatar) missing.push('photo');
  if (!user.email?.trim()) missing.push('email');
  const total = 4;
  return { done: total - missing.length, total, missing };
}
