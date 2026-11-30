import { CONFIDENCE_LABELS } from '@ecosystem/core';
import type { DatabaseAnalysis } from './analysis';
import { ROW_STATUS_LABELS, type RowStatus } from './dryRun';
import type { ExportScan } from './exportScan';

/**
 * Plain-text overview of a dry run (ADR 0025 § 6). Contains names, titles, counts and fixed reasons;
 * never cell values, so no amounts or health values. It is only saved when the owner downloads it.
 */
export function buildReport(scan: ExportScan, analyses: readonly DatabaseAnalysis[], exportedAt: string, createdAt: Date): string {
  const lines: string[] = [
    '# Notion-import: overzicht van de droogloop',
    '',
    `Gemaakt: ${createdAt.toISOString()}`,
    `Exportdatum: ${exportedAt}`,
    '',
    'Droogloop: er is niets geschreven. Een echte import kan pas na P-6 (inloggen en lokale versleuteling).',
    '',
    '## Export',
    '',
    `- Bestanden: ${scan.totalFiles}`,
    `- Databases herkend: ${scan.databases.length}`,
    `- Losse pagina’s buiten een database: ${scan.standalonePages.length}`
  ];
  if (scan.nestedZips.length) lines.push(`- Geneste ZIP’s, eerst uitpakken: ${scan.nestedZips.join(', ')}`);
  if (scan.tooLarge.length) lines.push(`- Te groot om te lezen, niet gebruikt: ${scan.tooLarge.join(', ')}`);
  if (scan.missingLinks.length) {
    lines.push(`- Ontbreekt in export: ${scan.missingLinks.length} verwijzing(en)`);
    for (const link of scan.missingLinks) lines.push(`  - ${link.from} → ${link.target}`);
  }

  for (const analysis of analyses) {
    lines.push('', `## ${analysis.databaseName}`, '');
    lines.push(`- Notion-ID: ${analysis.databaseId}`);
    lines.push(`- Bron: ${analysis.csvPath}${analysis.usesAllCsv ? '' : ' (geen _all.csv gevonden)'}`);
    lines.push(`- Mapper: ${analysis.mapperId ?? 'geen (niet importeren)'}`);
    if (analysis.error) {
      lines.push(`- Fout: ${analysis.error}`);
      continue;
    }
    lines.push(`- Bronrijen: ${analysis.rowCount}`);
    lines.push(`- Sleutels: ${analysis.keyKinds.notion_page_id} Notion-pagina-ID, ${analysis.keyKinds.replacement_key} vervangende sleutel`);
    lines.push(`- Rijkoppeling: ${(['bevestigd', 'aannemelijk', 'onzeker', 'handmatig_bevestigd'] as const)
      .map((confidence) => `${CONFIDENCE_LABELS[confidence]} ${analysis.confidences[confidence]}`).join('; ')}; geen koppeling ${analysis.confidences.niet_van_toepassing}`);
    lines.push(`- Bijlagen in de databasemap: ${analysis.attachments} (niet geïmporteerd in deze versie)`);
    if (analysis.unknownColumns.length) lines.push(`- Kolommen zonder mapping: ${analysis.unknownColumns.join(', ')}`);
    for (const relation of analysis.relations) {
      lines.push(`- Relatie ${relation.label}: ${relation.fromExport} uit de export, ${relation.missing} ontbrekend in de bronexport, ${relation.viaUnconfirmedMatch} via een nog niet bevestigde rijkoppeling`);
    }
    if (analysis.review.length) {
      lines.push('', '### Gebruikerscontrole vereist', '');
      for (const row of analysis.review) lines.push(`- ${row.title || '(zonder titel)'}: ${CONFIDENCE_LABELS[row.confidence]}. ${row.reason}`);
    }
    lines.push('', '### Uitkomst', '');
    for (const status of Object.keys(ROW_STATUS_LABELS) as RowStatus[]) {
      if (analysis.statuses[status]) lines.push(`- ${ROW_STATUS_LABELS[status]}: ${analysis.statuses[status]}`);
    }
    const notNew = analysis.rows.filter((row) => row.status !== 'nieuw' && row.status !== 'ongewijzigd');
    if (notNew.length) {
      lines.push('', '### Per rij', '');
      for (const row of notNew) lines.push(`- ${row.title || '(zonder titel)'}: ${ROW_STATUS_LABELS[row.status]}. ${row.reason}`);
    }
    if (analysis.coverage.withoutRow.length || analysis.coverage.ambiguous.length || analysis.coverage.unrecognizedPaths.length) {
      lines.push('', '### Pagina’s', '');
      for (const page of analysis.coverage.withoutRow) lines.push(`- Zonder rij, niet geïmporteerd: ${page.path}`);
      for (const page of analysis.coverage.ambiguous) lines.push(`- Niet eenduidig aan een rij gekoppeld: ${page.path}`);
      for (const path of analysis.coverage.unrecognizedPaths) lines.push(`- Geen pagina-ID in de bestandsnaam: ${path}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

export function reportFileName(createdAt: Date): string {
  return `notion-import-droogloop-${createdAt.toISOString().slice(0, 10)}.md`;
}
