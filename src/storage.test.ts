import { describe, expect, it } from 'vitest';
import {
  clearSavedQuotes,
  deleteSavedQuote,
  getSavedQuotes,
  saveSavedQuote,
  type SavedQuote,
} from './storage';

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
    clear: () => values.clear(),
    key: (index) => [...values.keys()][index] ?? null,
    get length() { return values.size; },
  };
}

function quote(id: string, savedAt: number): SavedQuote {
  return {
    id,
    savedAt,
    currency: 'USD',
    targetNetBrl: 6_000,
    rate: 5.5,
    rateDate: '2026-12-07',
    grossForeign: 1_200,
    netBrl: 6_000,
    platformFeePercent: 4,
    reservePercent: 5,
    fixedCostsBrl: 0,
  };
}

describe('saved quote history', () => {
  it('keeps the newest quote first and caps history at ten entries', () => {
    const storage = memoryStorage();
    for (let index = 0; index < 12; index += 1) {
      saveSavedQuote(quote(`q-${index}`, index), storage);
    }

    const quotes = getSavedQuotes(storage);
    expect(quotes).toHaveLength(10);
    expect(quotes[0].id).toBe('q-11');
    expect(quotes.at(-1)?.id).toBe('q-2');
  });

  it('ignores malformed persisted data instead of crashing', () => {
    const storage = memoryStorage();
    storage.setItem('margem-de-fora:saved-quotes', '{broken');

    expect(getSavedQuotes(storage)).toEqual([]);
  });

  it('deletes and clears saved quotes', () => {
    const storage = memoryStorage();
    saveSavedQuote(quote('q-1', 1), storage);
    saveSavedQuote(quote('q-2', 2), storage);

    deleteSavedQuote('q-1', storage);
    expect(getSavedQuotes(storage).map((item) => item.id)).toEqual(['q-2']);

    clearSavedQuotes(storage);
    expect(getSavedQuotes(storage)).toEqual([]);
  });
});
