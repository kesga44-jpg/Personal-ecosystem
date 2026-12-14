/** Wait for every open, including late successes, before propagating a failure. */
export async function openResources<T extends { close(): void }>(openers: readonly (() => Promise<T>)[]): Promise<T[]> {
  const results = await Promise.allSettled(openers.map(async (open) => open()));
  const failure = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
  const opened = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
  if (failure) {
    for (const resource of opened) {
      try { resource.close(); } catch { /* Continue releasing the remaining handles. */ }
    }
    throw failure.reason;
  }
  return opened;
}
