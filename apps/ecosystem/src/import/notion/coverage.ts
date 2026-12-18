import type { DatabaseAnalysis } from './analysis';

/** Aggregate preview only; never treats an unmapped or failed database as imported. */
export function summarizeImportCoverage(analyses: readonly DatabaseAnalysis[]) {
  return analyses.reduce((total, database) => ({
    databases: total.databases + 1,
    rows: total.rows + database.rowCount,
    unmapped: total.unmapped + Number(database.mapperId === null),
    failed: total.failed + Number(database.error !== null),
    unknownColumns: total.unknownColumns + database.unknownColumns.length,
    attachments: total.attachments + database.attachments,
    conflicts: total.conflicts + (database.statuses.conflict ?? 0),
    review: total.review + database.review.length
  }), { databases: 0, rows: 0, unmapped: 0, failed: 0, unknownColumns: 0, attachments: 0, conflicts: 0, review: 0 });
}
