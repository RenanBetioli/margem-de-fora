// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Theme } from '@astryxdesign/core/theme';
import App from './App';
import { defaultThemeSlug, themes } from './astryx-themes';

const responseBody = {
  base: 'USD',
  quote: 'BRL',
  date: '2026-12-07',
  rate: 5.5,
};

function renderApp() {
  return render(
    <Theme theme={themes[defaultThemeSlug]} mode="light">
      <App />
    </Theme>,
  );
}

describe('Margem de Fora workspace', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(responseBody), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('loads a reference rate without sending quote amounts to the API', async () => {
    renderApp();

    expect(await screen.findByText(/frankfurter/i)).toBeInTheDocument();
    expect(screen.getByText(/07\/12\/2026/)).toBeInTheDocument();

    const fetchMock = vi.mocked(fetch);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'https://api.frankfurter.dev/v2/rate/usd/brl',
    );
    expect(String(fetchMock.mock.calls[0][0])).not.toContain('6000');
  });

  it('saves a quote snapshot in local browser storage', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText(/frankfurter/i);

    await user.click(screen.getByRole('button', { name: /salvar cotação/i }));

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('margem-de-fora:saved-quotes') ?? '[]');
      expect(saved).toHaveLength(1);
      expect(saved[0].currency).toBe('USD');
      expect(saved[0].targetNetBrl).toBe(6_000);
    });
    expect(screen.getByText(/salva localmente/i)).toBeInTheDocument();
  });
});
