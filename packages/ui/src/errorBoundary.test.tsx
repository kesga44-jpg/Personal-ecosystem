import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './index';

let broken = true;
function Probe() {
  if (broken) throw new Error('kapot');
  return <p>Werkt</p>;
}

describe('ErrorBoundary', () => {
  afterEach(() => { broken = true; });

  it('toont een melding, geeft de fout door en herstelt na opnieuw proberen', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onError = vi.fn();
    render(<ErrorBoundary onError={onError}><Probe /></ErrorBoundary>);
    expect(screen.getByRole('alert').textContent).toContain('niet worden getoond');
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'kapot' }));
    broken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Opnieuw proberen' }));
    expect(screen.getByText('Werkt')).toBeTruthy();
  });
});
