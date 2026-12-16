import { openLocalDatabase } from '@ecosystem/storage';
import { inMonth, type Transaction } from '../financien/domain';
import { historicalIncomeReport } from '../financien/incomeAllocation';
import { databaseConfig as financienConfig } from '../financien/storage';

/** Persoonlijk deel van werkelijk netto-inkomen per maand uit Financiën (alleen lezen), voor de 10/10-regel. */
export async function loadIncomeByMonth(months: readonly string[]): Promise<Record<string, number>> {
  const database = await openLocalDatabase(financienConfig);
  try {
    const transactions = await database.list<Transaction>('transactions');
    return Object.fromEntries(months.map((month) => [month, historicalIncomeReport(inMonth(transactions, month), []).personalCents]));
  } finally {
    database.close();
  }
}
