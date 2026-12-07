export interface SavedQuote {
  id: string;
  savedAt: number;
  currency: string;
  targetNetBrl: number;
  rate: number;
  rateDate: string;
  grossForeign: number;
  netBrl: number;
  platformFeePercent: number;
  reservePercent: number;
  fixedCostsBrl: number;
}

const STORAGE_KEY = 'margem-de-fora:saved-quotes';
const MAX_SAVED_QUOTES = 10;

function getBrowserStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

function isSavedQuote(value: unknown): value is SavedQuote {
  if (typeof value !== 'object' || value === null) return false;
  const quote = value as Partial<SavedQuote>;
  return (
    typeof quote.id === 'string' &&
    typeof quote.savedAt === 'number' && Number.isFinite(quote.savedAt) &&
    typeof quote.currency === 'string' && /^[A-Z]{3}$/.test(quote.currency) &&
    typeof quote.rateDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(quote.rateDate) &&
    typeof quote.targetNetBrl === 'number' && Number.isFinite(quote.targetNetBrl) &&
    typeof quote.rate === 'number' && Number.isFinite(quote.rate) && quote.rate > 0 &&
    typeof quote.grossForeign === 'number' && Number.isFinite(quote.grossForeign) &&
    typeof quote.netBrl === 'number' && Number.isFinite(quote.netBrl) &&
    typeof quote.platformFeePercent === 'number' && Number.isFinite(quote.platformFeePercent) &&
    typeof quote.reservePercent === 'number' && Number.isFinite(quote.reservePercent) &&
    typeof quote.fixedCostsBrl === 'number' && Number.isFinite(quote.fixedCostsBrl)
  );
}

function readQuotes(storage: Storage | undefined): SavedQuote[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSavedQuote).sort((a, b) => b.savedAt - a.savedAt).slice(0, MAX_SAVED_QUOTES);
  } catch {
    return [];
  }
}

function writeQuotes(storage: Storage | undefined, quotes: SavedQuote[]): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(quotes));
  } catch {
    // Storage can be unavailable or full; the calculator still works in memory.
  }
}

export function getSavedQuotes(storage = getBrowserStorage()): SavedQuote[] {
  return readQuotes(storage);
}

export function saveSavedQuote(quote: SavedQuote, storage = getBrowserStorage()): void {
  if (!isSavedQuote(quote) || !storage) return;
  const next = [quote, ...readQuotes(storage).filter((item) => item.id !== quote.id)]
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_SAVED_QUOTES);
  writeQuotes(storage, next);
}

export function deleteSavedQuote(id: string, storage = getBrowserStorage()): void {
  if (!storage) return;
  writeQuotes(storage, readQuotes(storage).filter((quote) => quote.id !== id));
}

export function clearSavedQuotes(storage = getBrowserStorage()): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // A storage failure should never block a new quote.
  }
}
