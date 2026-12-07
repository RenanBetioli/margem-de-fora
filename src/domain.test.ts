import { describe, expect, it } from 'vitest';
import { calculateQuote } from './domain';

describe('calculateQuote', () => {
  it('grosses up the target for percentage fees, reserve, and fixed costs', () => {
    const quote = calculateQuote({
      targetNetBrl: 5_000,
      rateBrlPerUnit: 5,
      platformFeePercent: 10,
      reservePercent: 5,
      fixedCostsBrl: 50,
    });

    expect(quote.grossForeign).toBe(1_188.24);
    expect(quote.grossBrl).toBe(5_941.2);
    expect(quote.platformFeeBrl).toBe(594.12);
    expect(quote.reserveBrl).toBe(297.06);
    expect(quote.fixedCostsBrl).toBe(50);
    expect(quote.netBrl).toBeGreaterThanOrEqual(5_000);
  });

  it('rejects percentages that leave no positive net share', () => {
    expect(() => calculateQuote({
      targetNetBrl: 1_000,
      rateBrlPerUnit: 5,
      platformFeePercent: 70,
      reservePercent: 30,
      fixedCostsBrl: 0,
    })).toThrow(/percentuais/i);
  });

  it('rejects zero or negative amounts and rates', () => {
    expect(() => calculateQuote({
      targetNetBrl: 0,
      rateBrlPerUnit: 5,
      platformFeePercent: 0,
      reservePercent: 0,
      fixedCostsBrl: 0,
    })).toThrow(/valor líquido/i);

    expect(() => calculateQuote({
      targetNetBrl: 1_000,
      rateBrlPerUnit: 0,
      platformFeePercent: 0,
      reservePercent: 0,
      fixedCostsBrl: 0,
    })).toThrow(/cotação/i);
  });
});
