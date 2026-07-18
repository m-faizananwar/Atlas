/**
 * Deliberately vulnerable release v2.8.0 behavior.
 * The v2 key is read before the migrated namespace has warmed.
 */
export function readCheckout(cache, id) {
  return cache.get(`checkout:v2:${id}`);
}
