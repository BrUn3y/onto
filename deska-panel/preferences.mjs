const key = 'preferences';
export const DEFAULT_REQUIRES_CFE = true;

export async function readPreference(storage) {
  const value = await storage.get(key);
  if (value == null) return DEFAULT_REQUIRES_CFE;
  if (value.schemaVersion !== 1 || typeof value.requiresCfe !== 'boolean') {
    throw new Error('Unsupported preferences');
  }
  return value.requiresCfe;
}

export function savePreference(storage, requiresCfe) {
  return storage.set(key, { schemaVersion: 1, requiresCfe });
}
