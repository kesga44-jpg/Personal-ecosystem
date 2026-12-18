import { useState } from 'react';
import { openLocalDatabase } from '@ecosystem/storage';
import { Button, Card, ErrorBanner, Field } from '@ecosystem/ui';
import { MANUAL_SECTIONS, type ManualSection, type ManualSectionId } from '../../modules/financien/domain';
import { databaseConfig } from '../../modules/financien/storage';
import { MAX_TEXT_BYTES } from './exportScan';
import { previewManualSection } from './manualPreview';

export function ManualPreviewCard() {
  const [id, setId] = useState<ManualSectionId>('uitgangspunten');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ReturnType<typeof previewManualSection> | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function review() {
    if (!file || busy) return;
    setError('');
    setPreview(null);
    setBusy(true);
    try {
      if (file.size > MAX_TEXT_BYTES) throw new Error('Het Markdown-bestand is te groot.');
      const text = await file.text();
      const db = await openLocalDatabase(databaseConfig);
      try {
        const current = await db.get<ManualSection>('manual', id);
        setPreview(previewManualSection(id, text, current ? [current] : [], new Date().toISOString()));
      } finally {
        db.close();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'De sectie kon niet worden gecontroleerd.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Money Manual vergelijken">
      <div className="stack">
        <Field label="Markdown-bestand">
          <input type="file" accept=".md,text/markdown" disabled={busy} onChange={event => {
            setFile(event.currentTarget.files?.[0] ?? null);
            setPreview(null);
            setError('');
          }} />
        </Field>
        <Field label="Sectie in Financiën">
          <select value={id} disabled={busy} onChange={event => {
            setId(event.target.value as ManualSectionId);
            setPreview(null);
            setError('');
          }}>
            {MANUAL_SECTIONS.map(section => <option key={section} value={section}>{section}</option>)}
          </select>
        </Field>
        <Button variant="secondary" disabled={!file || busy} onClick={() => void review()}>Sectie vergelijken</Button>
        {error && <ErrorBanner message={error} />}
        {preview?.status === 'unchanged' && <p role="status">Bron en sectie zijn gelijk.</p>}
        {preview?.status === 'new' && <p role="status">Nieuwe tekst voor een lege sectie.</p>}
        {preview?.status === 'conflict' && <p role="status">De brontekst verschilt van de bestaande sectie.</p>}
        {preview?.status === 'conflict' && (
          <details>
            <summary>Bestaande sectie bekijken</summary>
            <p style={{ whiteSpace: 'pre-wrap' }}>{preview.current.text}</p>
          </details>
        )}
        {preview?.proposed && (
          <details>
            <summary>Brontekst bekijken</summary>
            <p style={{ whiteSpace: 'pre-wrap' }}>{preview.proposed.text}</p>
          </details>
        )}
      </div>
    </Card>
  );
}
