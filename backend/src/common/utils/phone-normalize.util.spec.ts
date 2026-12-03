import { normalizePhoneDigits } from './phone-normalize.util';

describe('phone-normalize.util (India mobile normalization)', () => {
  it('normalizes +91, 91, 0-prefixed, and spaced Indian mobiles to 10 digits', () => {
    expect(normalizePhoneDigits('+91 98204 11220')).toBe('9820411220');
    expect(normalizePhoneDigits('91-98204-11220')).toBe('9820411220');
    expect(normalizePhoneDigits('09820411220')).toBe('9820411220');
    expect(normalizePhoneDigits('9820411220')).toBe('9820411220');
    expect(normalizePhoneDigits('00919820411220')).toBe('9820411220');
  });

  it('preserves non-Indian digit strings without corrupting legacy tests', () => {
    expect(normalizePhoneDigits('03001234567')).toBe('03001234567');
    expect(normalizePhoneDigits('')).toBeNull();
    expect(normalizePhoneDigits(null)).toBeNull();
  });
});
