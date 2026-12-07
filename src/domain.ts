export interface QuoteInput {
  targetNetBrl: number;
  rateBrlPerUnit: number;
  platformFeePercent: number;
  reservePercent: number;
  fixedCostsBrl: number;
}

export interface QuoteBreakdown {
  grossForeign: number;
  grossBrl: number;
  platformFeeBrl: number;
  reserveBrl: number;
  fixedCostsBrl: number;
  netBrl: number;
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function ceilMoney(value: number): number {
  return Math.ceil(value * 100 - 1e-8) / 100;
}

export function calculateQuote(input: QuoteInput): QuoteBreakdown {
  const {
    targetNetBrl,
    rateBrlPerUnit,
    platformFeePercent,
    reservePercent,
    fixedCostsBrl,
  } = input;

  if (!Number.isFinite(targetNetBrl) || targetNetBrl <= 0) {
    throw new RangeError('O valor líquido desejado deve ser maior que zero.');
  }
  if (!Number.isFinite(rateBrlPerUnit) || rateBrlPerUnit <= 0) {
    throw new RangeError('A cotação precisa ser maior que zero.');
  }
  if (
    !Number.isFinite(platformFeePercent) ||
    !Number.isFinite(reservePercent) ||
    platformFeePercent < 0 ||
    reservePercent < 0 ||
    platformFeePercent + reservePercent >= 100
  ) {
    throw new RangeError('Os percentuais combinados precisam ser menores que 100%.');
  }
  if (!Number.isFinite(fixedCostsBrl) || fixedCostsBrl < 0) {
    throw new RangeError('Os custos fixos não podem ser negativos.');
  }

  const target = roundMoney(targetNetBrl);
  const fixed = roundMoney(fixedCostsBrl);
  const feeRate = platformFeePercent / 100;
  const reserveRate = reservePercent / 100;
  const retainedShare = 1 - feeRate - reserveRate;
  const minimumGrossBrl = (target + fixed) / retainedShare;
  let grossForeign = ceilMoney(minimumGrossBrl / rateBrlPerUnit);

  const calculateAmounts = (gross: number) => {
    const grossBrl = roundMoney(gross * rateBrlPerUnit);
    const platformFeeBrl = roundMoney(grossBrl * feeRate);
    const reserveBrl = roundMoney(grossBrl * reserveRate);
    const netBrl = roundMoney(grossBrl - platformFeeBrl - reserveBrl - fixed);
    return { grossBrl, platformFeeBrl, reserveBrl, netBrl };
  };

  let amounts = calculateAmounts(grossForeign);
  for (let cents = 0; amounts.netBrl < target && cents < 100; cents += 1) {
    grossForeign = roundMoney(grossForeign + 0.01);
    amounts = calculateAmounts(grossForeign);
  }

  return {
    grossForeign,
    ...amounts,
    fixedCostsBrl: fixed,
  };
}
