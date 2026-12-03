/**
 * Normalizes an Indian mobile phone string (e.g. "+91 98204 11220", "098204-11220", "9820411220")
 * into a canonical 10-digit Indian mobile number when applicable, or stripped digits otherwise.
 */
export function normalizePhoneDigits(phone?: string | null): string | null {
  if (!phone || typeof phone !== 'string') {
    return null;
  }

  const digits = phone.replace(/\D/g, '');
  if (!digits) {
    return null;
  }

  // Handle +91 / 91 country code prefix (e.g. 919820411220 -> 9820411220)
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  // Handle 0091 prefix
  if (digits.length === 14 && digits.startsWith('0091') && /^[6-9]/.test(digits.slice(4))) {
    return digits.slice(4);
  }
  // Handle STD leading 0 before 10-digit Indian mobile (e.g. 09820411220 -> 9820411220)
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return digits.slice(1);
  }

  return digits;
}
