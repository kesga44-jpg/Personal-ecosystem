import { describe, expect, it } from 'vitest';
import { previewManualSection } from './manualPreview';

const now = '2026-01-01T12:00:00Z';
describe('Money Manual import preview', () => {
  const existing = [{ id: 'strategie' as const, text: 'Bestaande strategie', updatedAt: now }];
  it('flags different text instead of overwriting', () => {
    expect(previewManualSection('strategie', 'Nieuwe strategie', existing, now).status).toBe('conflict');
    expect(existing[0]!.text).toBe('Bestaande strategie');
  });
  it('skips identical text', () => {
    expect(previewManualSection('strategie', ' Bestaande strategie ', existing, now).status).toBe('unchanged');
  });
  it('proposes new text for an empty section', () => {
    expect(previewManualSection('notities', 'Nieuwe notitie', existing, now).status).toBe('new');
  });
  it('rejects empty text', () => {
    expect(() => previewManualSection('strategie', ' ', existing, now)).toThrow();
  });
});
