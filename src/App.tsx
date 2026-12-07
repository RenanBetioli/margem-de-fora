import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Center } from '@astryxdesign/core/Center';
import { Divider } from '@astryxdesign/core/Divider';
import { Grid } from '@astryxdesign/core/Grid';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Section } from '@astryxdesign/core/Section';
import { Selector } from '@astryxdesign/core/Selector';
import { Text } from '@astryxdesign/core/Text';
import { calculateQuote, type QuoteBreakdown } from './domain';
import { loadRate, type RateResult } from './rates';
import {
  clearSavedQuotes,
  deleteSavedQuote,
  getSavedQuotes,
  saveSavedQuote,
  type SavedQuote,
} from './storage';

const CURRENCIES = [
  { code: 'USD', name: 'Dólar americano' },
  { code: 'EUR', name: 'Euro' },
  { code: 'GBP', name: 'Libra esterlina' },
  { code: 'CAD', name: 'Dólar canadense' },
  { code: 'AUD', name: 'Dólar australiano' },
];

const INITIAL_INPUT = {
  currency: 'USD',
  targetNetBrl: 6_000,
  platformFeePercent: 4,
  reservePercent: 5,
  fixedCostsBrl: 0,
};

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatRate(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value);
}

function formatDate(value: string): string {
  const date = new Date(`${value}T12:00:00.000Z`);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function formatPercent(value: number): string {
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(value)}%`;
}

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível calcular esta cotação.';
}

function BreakdownRow({ label, value, isStrong = false }: {
  label: string;
  value: string;
  isStrong?: boolean;
}) {
  return (
    <HStack className={`breakdown-row${isStrong ? ' breakdown-row-strong' : ''}`} hAlign="between" gap={3}>
      <Text type={isStrong ? 'label' : 'body'} color={isStrong ? 'primary' : 'secondary'}>{label}</Text>
      <Text type={isStrong ? 'label' : 'body'} color={isStrong ? 'primary' : 'secondary'} hasTabularNumbers>{value}</Text>
    </HStack>
  );
}

function QuoteHistory({ quotes, onDelete, onClear }: {
  quotes: SavedQuote[];
  onDelete: (id: string) => void;
  onClear: () => void;
}) {
  return (
    <VStack as="section" className="history-section" gap={4} aria-labelledby="history-title">
      <HStack className="history-heading" hAlign="between" vAlign="center" gap={3} wrap="wrap">
        <VStack gap={1}>
          <Text type="label" color="accent">NO SEU NAVEGADOR</Text>
          <Heading level={2} id="history-title">Cotações salvas</Heading>
        </VStack>
        {quotes.length > 0 && (
          <Button label="Limpar histórico" variant="ghost" onClick={onClear} />
        )}
      </HStack>
      <Divider />
      {quotes.length === 0 ? (
        <Text type="body" color="secondary">As simulações que você salvar aparecem aqui. Nada é enviado junto com a consulta de câmbio.</Text>
      ) : (
        <ol className="history-list">
          {quotes.map((quote) => (
            <li className="history-item" key={quote.id}>
              <HStack className="history-row" hAlign="between" vAlign="center" gap={4} wrap="wrap">
                <VStack gap={1}>
                  <Text type="label" hasTabularNumbers>
                    {formatCurrency(quote.targetNetBrl, 'BRL')} líquidos → {formatCurrency(quote.grossForeign, quote.currency)}
                  </Text>
                  <Text type="supporting" color="secondary">
                    {quote.currency}/BRL · taxa de {formatDate(quote.rateDate)} · salva em {new Intl.DateTimeFormat('pt-BR').format(new Date(quote.savedAt))}
                  </Text>
                </VStack>
                <Button label="Remover" variant="ghost" onClick={() => onDelete(quote.id)} />
              </HStack>
            </li>
          ))}
        </ol>
      )}
    </VStack>
  );
}

export default function App() {
  const [input, setInput] = useState(INITIAL_INPUT);
  const [rateResult, setRateResult] = useState<RateResult | null>(null);
  const [rateError, setRateError] = useState<string | null>(null);
  const [isLoadingRate, setIsLoadingRate] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const forceNextRefresh = useRef(false);
  const [savedQuotes, setSavedQuotes] = useState(() => getSavedQuotes());
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  // A manual refresh must re-run this effect even when the currency is unchanged.
  // biome-ignore lint/correctness/useExhaustiveDependencies: refreshKey is an explicit reload trigger.
  useEffect(() => {
    let isCurrent = true;
    const forceRefresh = forceNextRefresh.current;
    forceNextRefresh.current = false;
    setRateResult(null);
    setRateError(null);
    setIsLoadingRate(true);

    void loadRate(input.currency, 'BRL', { forceRefresh })
      .then((result) => {
        if (isCurrent) setRateResult(result);
      })
      .catch((error: unknown) => {
        if (isCurrent) setRateError(errorMessage(error));
      })
      .finally(() => {
        if (isCurrent) setIsLoadingRate(false);
      });

    return () => { isCurrent = false; };
  }, [input.currency, refreshKey]);

  const calculation = useMemo((): { quote: QuoteBreakdown | null; error: string | null } => {
    if (!rateResult) return { quote: null, error: null };
    try {
      return {
        quote: calculateQuote({
          targetNetBrl: input.targetNetBrl,
          rateBrlPerUnit: rateResult.snapshot.rate,
          platformFeePercent: input.platformFeePercent,
          reservePercent: input.reservePercent,
          fixedCostsBrl: input.fixedCostsBrl,
        }),
        error: null,
      };
    } catch (error) {
      return { quote: null, error: errorMessage(error) };
    }
  }, [input, rateResult]);

  function updateInput<Key extends keyof typeof INITIAL_INPUT>(key: Key, value: (typeof INITIAL_INPUT)[Key]) {
    setInput((current) => ({ ...current, [key]: value }));
    setSavedMessage(null);
  }

  function refreshRate() {
    forceNextRefresh.current = true;
    setRefreshKey((current) => current + 1);
  }

  function saveQuote() {
    if (!rateResult || !calculation.quote) return;
    const quote = calculation.quote;
    const record: SavedQuote = {
      id: createId(),
      savedAt: Date.now(),
      currency: input.currency,
      targetNetBrl: input.targetNetBrl,
      rate: rateResult.snapshot.rate,
      rateDate: rateResult.snapshot.date,
      grossForeign: quote.grossForeign,
      netBrl: quote.netBrl,
      platformFeePercent: input.platformFeePercent,
      reservePercent: input.reservePercent,
      fixedCostsBrl: input.fixedCostsBrl,
    };
    saveSavedQuote(record);
    const updated = getSavedQuotes();
    setSavedQuotes(updated);
    setSavedMessage(updated.some((item) => item.id === record.id)
      ? 'Cotação salva localmente.'
      : 'O navegador não permitiu salvar esta cotação.');
  }

  function removeQuote(id: string) {
    deleteSavedQuote(id);
    setSavedQuotes(getSavedQuotes());
  }

  function clearHistory() {
    clearSavedQuotes();
    setSavedQuotes([]);
  }

  const quote = calculation.quote;
  const rate = rateResult?.snapshot;
  const rateStatus = rate
    ? rateResult?.freshness === 'stale'
      ? 'Frankfurter · sem conexão; usando a última taxa salva.'
      : rateResult?.freshness === 'cached'
        ? 'Frankfurter · taxa recente recuperada do cache local.'
        : 'Frankfurter · taxa de referência atualizada.'
    : rateError ?? (isLoadingRate ? 'Buscando taxa de referência…' : 'Taxa indisponível.');

  return (
    <Center role="main" style={{ minHeight: '100svh' }}>
      <Section width="100%" maxWidth={1240} padding={6} variant="transparent">
        <VStack className="page-layout" gap={8}>
          <HStack as="header" className="site-header" hAlign="between" vAlign="center" gap={4} wrap="wrap">
            <HStack className="brand-lockup" gap={2} vAlign="center">
              <VStack gap={0}>
                <Text type="label">Margem de Fora</Text>
                <Text type="supporting" color="secondary">Precificação internacional</Text>
              </VStack>
            </HStack>
            <HStack gap={2} wrap="wrap">
              <Badge label="Local-first" variant="neutral" />
              <Badge label="Sem chave de API" variant="info" />
            </HStack>
          </HStack>

          <Grid columns={{ minWidth: 480, repeat: 'fit' }} align="start" gap={6}>
            <VStack className="input-column" gap={5}>
              <VStack className="intro-copy" gap={3}>
                <Text type="label" color="accent">CÂMBIO COM A SUA MARGEM EM PRIMEIRO LUGAR</Text>
                <Heading level={1} className="hero-title">Defina o líquido. Descubra quanto cobrar.</Heading>
                <Text type="body" color="secondary" as="p">
                  Uma estimativa clara para propostas em moeda estrangeira — com taxas e reservas definidas por você.
                </Text>
              </VStack>

              <Card padding={5}>
                <VStack className="form-panel" gap={4}>
                  <VStack gap={1}>
                    <Heading level={2}>Sua meta</Heading>
                    <Text type="supporting" color="secondary">Os valores desta simulação ficam neste navegador.</Text>
                  </VStack>
                  <NumberInput
                    label="Quanto quer receber líquido?"
                    value={input.targetNetBrl}
                    onChange={(value) => updateInput('targetNetBrl', value)}
                    min={1}
                    step={100}
                    units="R$"
                    formatValue={(value) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}
                    isWheelEnabled={false}
                    hasNumberSteppers
                  />
                  <Selector
                    label="Moeda da cobrança"
                    options={CURRENCIES.map(({ code, name }) => ({ value: code, label: `${code} · ${name}` }))}
                    value={input.currency}
                    onChange={(value) => {
                      if (value) updateInput('currency', value);
                    }}
                    placeholder="Escolha a moeda"
                    presentation="adaptive"
                  />
                  <Grid columns={{ minWidth: 210 }} gap={3}>
                    <NumberInput
                      label="Taxa da plataforma"
                      value={input.platformFeePercent}
                      onChange={(value) => updateInput('platformFeePercent', value)}
                      min={0}
                      max={99.99}
                      step={0.25}
                      units="%"
                      formatValue={(value) => formatPercent(value).replace('%', '')}
                      isWheelEnabled={false}
                    />
                    <NumberInput
                      label="Reserva manual"
                      value={input.reservePercent}
                      onChange={(value) => updateInput('reservePercent', value)}
                      min={0}
                      max={99.99}
                      step={0.25}
                      units="%"
                      description="Definida por você; não é cálculo de tributos."
                      formatValue={(value) => formatPercent(value).replace('%', '')}
                      isWheelEnabled={false}
                    />
                  </Grid>
                  <NumberInput
                    label="Custo fixo da transação"
                    value={input.fixedCostsBrl}
                    onChange={(value) => updateInput('fixedCostsBrl', value)}
                    min={0}
                    step={1}
                    units="R$"
                    formatValue={(value) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}
                    isWheelEnabled={false}
                  />
                </VStack>
              </Card>
            </VStack>

            <Card padding={6}>
              <VStack className="result-panel" gap={4}>
                <HStack className="result-heading" hAlign="between" vAlign="start" gap={3}>
                  <VStack gap={1}>
                    <Text type="label" color="accent">VALOR BRUTO ESTIMADO</Text>
                    <Heading level={2}>Cotação mínima</Heading>
                  </VStack>
                  <Button
                    label="Atualizar taxa"
                    variant="secondary"
                    onClick={refreshRate}
                    isLoading={isLoadingRate}
                  />
                </HStack>

                <VStack className="quote-hero" gap={2}>
                  <Heading level={2} className="quote-amount">
                    {quote ? formatCurrency(quote.grossForeign, input.currency) : '—'}
                  </Heading>
                  <Text type="body" color="secondary">
                    Para buscar {formatCurrency(input.targetNetBrl, 'BRL')} líquidos após os custos informados.
                  </Text>
                </VStack>

                <HStack className="rate-strip" hAlign="between" vAlign="center" gap={3} wrap="wrap">
                  <VStack gap={0.5}>
                    <Text type="supporting" color="secondary">Taxa de referência</Text>
                    <Text type="label" hasTabularNumbers>
                      {rate ? `1 ${input.currency} = R$ ${formatRate(rate.rate)}` : '—'}
                    </Text>
                  </VStack>
                  <Badge
                    label={rate ? `${input.currency}/BRL · ${formatDate(rate.date)}` : isLoadingRate ? 'Carregando' : 'Indisponível'}
                    variant={rateResult?.freshness === 'stale' ? 'warning' : rate ? 'success' : 'neutral'}
                  />
                </HStack>
                <Text type="supporting" color={rateResult?.freshness === 'stale' ? 'accent' : 'secondary'} aria-live="polite">
                  {rateStatus}
                </Text>

                {calculation.error && (
                  <Text type="supporting" color="accent" role="alert">{calculation.error}</Text>
                )}

                <Divider />
                <VStack className="breakdown" gap={2} aria-label="Composição da cotação">
                  <BreakdownRow label="Valor bruto convertido" value={quote ? formatCurrency(quote.grossBrl, 'BRL') : '—'} />
                  <BreakdownRow label={`Taxa da plataforma · ${formatPercent(input.platformFeePercent)}`} value={quote ? `− ${formatCurrency(quote.platformFeeBrl, 'BRL')}` : '—'} />
                  <BreakdownRow label={`Reserva manual · ${formatPercent(input.reservePercent)}`} value={quote ? `− ${formatCurrency(quote.reserveBrl, 'BRL')}` : '—'} />
                  <BreakdownRow label="Custo fixo" value={quote ? `− ${formatCurrency(quote.fixedCostsBrl, 'BRL')}` : '—'} />
                  <Divider />
                  <BreakdownRow label="Líquido estimado" value={quote ? formatCurrency(quote.netBrl, 'BRL') : '—'} isStrong />
                </VStack>

                <VStack hAlign="stretch" gap={2}>
                  <Button
                    label="Salvar cotação"
                    variant="primary"
                    onClick={saveQuote}
                    isDisabled={!quote || !rate}
                  />
                  {savedMessage && (
                    <Text type="supporting" color={savedMessage.includes('não permitiu') ? 'accent' : 'secondary'} aria-live="polite">
                      {savedMessage}
                    </Text>
                  )}
                </VStack>
                <VStack className="fine-print">
                  <Text type="supporting" color="secondary">
                    Taxa de referência, não uma cotação garantida pelo seu banco. Confirme o valor final com a instituição que fará a conversão.
                  </Text>
                </VStack>
              </VStack>
            </Card>
          </Grid>

          <QuoteHistory quotes={savedQuotes} onDelete={removeQuote} onClear={clearHistory} />

          <HStack as="footer" className="privacy-footer" hAlign="between" gap={3} wrap="wrap">
            <Text type="supporting" color="secondary">Privacidade: o app envia somente o par de moedas para consultar a taxa.</Text>
            <Text type="supporting" color="secondary">Sem conta · sem backend · sem dados de cliente</Text>
          </HStack>
        </VStack>
      </Section>
    </Center>
  );
}
