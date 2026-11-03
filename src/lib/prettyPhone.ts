/** "+919800022233" becomes "+91 98000 22233", the way people read Indian mobile numbers. */
export const prettyPhone = (p: string): string => (/^\+91\d{10}$/.test(p) ? `+91 ${p.slice(3, 8)} ${p.slice(8)}` : p);
