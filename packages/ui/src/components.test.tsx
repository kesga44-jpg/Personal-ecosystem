import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppShell, DataTable, Toast } from './index';

afterEach(() => vi.useRealTimers());

describe('AppShell', () => {
  it('toont merk, navigatie en een eigen statusbalk in plaats van de standaardtekst', () => {
    render(
      <MemoryRouter>
        <AppShell appName="Groei" appMark="G" navigation={[{ to: '/', label: 'Start', icon: '⌂' }]} statusSlot={<span>Kluis vergrendeld</span>}>
          <p>Inhoud</p>
        </AppShell>
      </MemoryRouter>
    );
    expect(screen.getByRole('navigation', { name: 'Groei navigatie' })).toBeTruthy();
    expect(screen.getByText('Kluis vergrendeld')).toBeTruthy();
    expect(screen.queryByText('Persoonlijk. Lokaal. Van jou.')).toBeNull();
  });
});

describe('DataTable', () => {
  const rows = [{ id: 'a', naam: 'Brood', kcal: 250 }, { id: 'b', naam: 'Appel', kcal: 52 }];
  const columns = [
    { key: 'naam', header: 'Naam', render: (row: typeof rows[number]) => row.naam, sortValue: (row: typeof rows[number]) => row.naam },
    { key: 'kcal', header: 'kcal', render: (row: typeof rows[number]) => row.kcal, sortValue: (row: typeof rows[number]) => row.kcal }
  ];
  const names = () => screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0]!.textContent);

  it('sorteert oplopend en daarna aflopend op de gekozen kolom en meldt dat via aria-sort', () => {
    render(<DataTable caption="Voeding" columns={columns} rows={rows} rowKey={(row) => row.id} />);
    expect(names()).toEqual(['Brood', 'Appel']);
    fireEvent.click(screen.getByRole('button', { name: 'kcal' }));
    expect(names()).toEqual(['Appel', 'Brood']);
    expect(screen.getByRole('columnheader', { name: 'kcal' }).getAttribute('aria-sort')).toBe('ascending');
    fireEvent.click(screen.getByRole('button', { name: 'kcal' }));
    expect(names()).toEqual(['Brood', 'Appel']);
  });

  it('toont een lege toestand zonder rijen', () => {
    render(<DataTable caption="Voeding" columns={columns} rows={[]} rowKey={(row: { id: string }) => row.id} empty="Nog niets gegeten." />);
    expect(screen.getByText('Nog niets gegeten.')).toBeTruthy();
  });
});

describe('Toast', () => {
  it('verdwijnt na 5 seconden en kan worden weggeklikt', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<Toast message="Opgeslagen" onDismiss={onDismiss} />);
    expect(screen.getByRole('status').textContent).toContain('Opgeslagen');
    act(() => { vi.advanceTimersByTime(4999); });
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Melding sluiten' }));
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });
});
