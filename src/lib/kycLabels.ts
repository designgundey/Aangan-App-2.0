import type { StringKey } from '@/i18n';

/**
 * The backend's verification words, as a person should read them.
 *
 * `kyc_status` is none | partial | submitted | verified and a document's status is
 * pending | approved | rejected. Printing them raw put "Verification: none" on screen.
 * Anything the server adds later falls back to its own word rather than to a wrong label.
 */
const PROVIDER_KYC: Record<string, StringKey> = {
  none: 'kycState_none',
  partial: 'kycState_partial',
  submitted: 'kycState_submitted',
  verified: 'kycState_verified',
};

const DOCUMENT: Record<string, StringKey> = {
  pending: 'kycDoc_pending',
  approved: 'kycDoc_approved',
  rejected: 'kycDoc_rejected',
};

type T = (key: StringKey) => string;

export function kycStateLabel(t: T, status: string | undefined | null): string {
  if (!status) return t('kycState_none');
  const key = PROVIDER_KYC[status];
  return key ? t(key) : status;
}

export function kycDocLabel(t: T, status: string): string {
  const key = DOCUMENT[status];
  return key ? t(key) : status;
}
