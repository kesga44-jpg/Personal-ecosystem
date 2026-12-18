import { MANUAL_SECTIONS, validateManualSection, type ManualSection, type ManualSectionId } from '../../modules/financien/domain';

export function previewManualSection(id: ManualSectionId, sourceText: string, existing: readonly ManualSection[], now: string) {
  if (!MANUAL_SECTIONS.includes(id)) throw new Error('Onbekende Money Manual-sectie.');
  const text = sourceText.trim();
  if (!text) throw new Error('Geen brontekst.');
  const current = existing.find(section => section.id === id);
  const proposed = { id, text, updatedAt: now };
  validateManualSection(proposed);
  if (current?.text.trim() === text) return { status: 'unchanged' as const, proposed: null };
  if (current?.text.trim()) return { status: 'conflict' as const, current, proposed };
  return { status: 'new' as const, proposed };
}
