import { describe, expect, it } from 'vitest';
import { formatDuration, formatPhone, formatPriceCents } from './format';

describe('formatPhone', () => {
  it('formats a Brazilian E.164 phone number', () => {
    expect(formatPhone('+5511987654321')).toBe('(11) 98765-4321');
  });

  it('returns the original value for unsupported formats', () => {
    expect(formatPhone('1133334444')).toBe('1133334444');
  });
});

describe('formatPriceCents', () => {
  it('formats cents as Brazilian reais', () => {
    expect(formatPriceCents(1250)).toContain('12,50');
  });
});

describe('formatDuration', () => {
  it('formats durations as hours and minutes', () => {
    expect(formatDuration(90)).toBe('1h30');
    expect(formatDuration(60)).toBe('1h');
    expect(formatDuration(45)).toBe('45min');
  });
});
