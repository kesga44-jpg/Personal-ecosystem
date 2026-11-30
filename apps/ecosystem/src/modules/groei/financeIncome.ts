import { openLocalDatabase } from '@ecosystem/storage';
import { monthlyIncome, type Transaction } from '../financien/domain';
import { databaseConfig as financienConfig } from '../financien/storage';

/** Werkelijk inkomen per maand uit Financiën (alleen lezen), voor de 10/10-regel. */
export async function loadIncomeByMonth(months: readonly string[]): Promise<Record<string, number>> {
  const database = await openLocalDatabase(financienConfig);
  try {
    const transactions = await database.list<Transaction>('transactions');
    return Object.fromEntries(months.map((month) => [month, monthlyIncome(transactions, month)]));
  } finally {
    database.close();
  }
}
