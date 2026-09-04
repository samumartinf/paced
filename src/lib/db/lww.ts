export function shouldApplyRemote<T extends { _synced?: boolean; _updatedAt?: number }>(
  localRecord: T | null | undefined,
  remoteRecord: { _updatedAt?: number }
): boolean {
  if (!localRecord) return true;
  if (localRecord._synced === false) return false;
  return (remoteRecord._updatedAt ?? 0) > (localRecord._updatedAt ?? 0);
}
