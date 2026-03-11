/**
 * A simple LRU cache that calls `onEvict` when an entry is removed.
 * Used to manage ImageBitmap objects and explicitly free GPU memory.
 */
export class LruCache<K, V> {
  private readonly capacity: number
  private readonly onEvict: (value: V) => void
  // Map preserves insertion order; we use move-to-end on access for LRU behaviour.
  private readonly cache = new Map<K, V>()

  constructor(capacity: number, onEvict: (value: V) => void = () => {}) {
    this.capacity = capacity
    this.onEvict = onEvict
  }

  get(key: K): V | undefined {
    if (!this.cache.has(key)) return undefined
    // Move to end (most recently used)
    // biome-ignore lint/style/noNonNullAssertion: guarded by has() check above
    const value = this.cache.get(key)!
    this.cache.delete(key)
    this.cache.set(key, value)
    return value
  }

  set(key: K, value: V): void {
    if (this.cache.has(key)) {
      this.cache.delete(key)
    } else if (this.cache.size >= this.capacity) {
      // Evict least recently used (first entry)
      const [lruKey, lruValue] = this.cache.entries().next().value as [K, V]
      this.cache.delete(lruKey)
      this.onEvict(lruValue)
    }
    this.cache.set(key, value)
  }

  has(key: K): boolean {
    return this.cache.has(key)
  }

  delete(key: K): void {
    const value = this.cache.get(key)
    if (value !== undefined) {
      this.onEvict(value)
      this.cache.delete(key)
    }
  }

  keys(): IterableIterator<K> {
    return this.cache.keys()
  }

  clear(): void {
    for (const value of this.cache.values()) {
      this.onEvict(value)
    }
    this.cache.clear()
  }
}
