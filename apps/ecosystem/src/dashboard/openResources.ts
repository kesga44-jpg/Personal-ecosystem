/** Wait for every open, including late successes, before propagating a failure. */
type ResourceOpener = () => Promise<{ close(): void }>;
type Opened<T extends readonly ResourceOpener[]> = { -readonly [K in keyof T]: Awaited<ReturnType<T[K]>> };

export async function openResources<const T extends readonly ResourceOpener[]>(openers: T): Promise<Opened<T>> {
  const results = await Promise.allSettled(openers.map(async (open) => open()));
  const failure = results.find((result): result is PromiseRejectedResult => result.status === 'rejected');
  const opened = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []);
  if (failure) {
    for (const resource of opened) {
      try { resource.close(); } catch { /* Continue releasing the remaining handles. */ }
    }
    throw failure.reason;
  }
  // All opens fulfilled: map preserves the input order and length.
  return opened as Opened<T>;
}
