export function createDurableReadwriteTransaction(
  database: IDBDatabase,
  stores: string | string[]
): IDBTransaction {
  const transaction = database.transaction(stores, 'readwrite', { durability: 'strict' });
  if (transaction.durability !== 'strict') {
    try { transaction.abort(); } catch { /* The browser may already have aborted the transaction. */ }
    throw new Error('Deze browser kan herstelgegevens niet duurzaam vastleggen; herstel is geblokkeerd.');
  }
  return transaction;
}
