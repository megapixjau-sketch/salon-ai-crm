import { describe, expect, it } from 'vitest';
import { normalizePhone } from './whatsapp';

describe('normalizePhone', () => {
  it('keeps a phone number that already includes the country code', () => {
    expect(normalizePhone('+5511987654321')).toBe('5511987654321');
  });

  it('adds the Brazil country code to a local 10 or 11 digit number', () => {
    expect(normalizePhone('(11) 98765-4321')).toBe('5511987654321');
    expect(normalizePhone('1133334444')).toBe('551133334444');
  });

  it('rejects invalid phone numbers', () => {
    expect(() => normalizePhone('123')).toThrow('Formato de telefone inválido');
  });
});
