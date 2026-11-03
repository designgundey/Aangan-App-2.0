/** "+919800022233" becomes "+91 98000 22233", the way people read Indian mobile numbers. */
const NBSP = '\u00a0'; // keeps the number on one line
export const prettyPhone = (p: string): string => (/^\+91\d{10}$/.test(p) ? `+91${NBSP}${p.slice(3, 8)}${NBSP}${p.slice(8)}` : p);
