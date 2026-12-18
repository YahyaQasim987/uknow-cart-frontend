import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

interface CacheEntry {
  response: HttpResponse<unknown>;
  expiresAt: number;
  url: string;
  persistent: boolean;
}

interface StoredCacheEntry {
  url: string;
  status: number;
  statusText: string;
  body: unknown;
  expiresAt: number;
  storedAt: number;
}

const MAX_ENTRIES = 200;
const MAX_SESSION_ENTRIES = 60;
const SESSION_PREFIX = 'uknow_http_cache_v1:';

// Public storefront reads only; private/account reads stay in RAM.
const PUBLIC_CATALOG_URL = /\/api\/v1\/(products|categories|brands|banners|settings|deals|ads|seo\/entities)(\/|\?|$)/i;
const NON_PUBLIC_URL = /\/(admin|my-orders|payment-proofs|private-uploads)(\/|\?|$)/i;

// Which cached resource families each API mutation makes stale.
const MUTATION_RESOURCES: Record<string, string[]> = {
  cart: ['cart'],
  wishlist: ['wishlist'],
  notifications: ['notifications'],
  products: ['products', 'facets', 'inventory', 'deals'],
  variants: ['products', 'facets', 'inventory', 'deals'],
  inventory: ['products', 'inventory', 'deals'],
  categories: ['categories', 'brands', 'facets', 'products'],
  brands: ['categories', 'brands', 'facets', 'products'],
  orders: ['orders', 'inventory', 'analytics', 'customers', 'products'],
  banners: ['banners', 'facets'],
  settings: ['settings'],
  deals: ['deals'],
  reviews: ['reviews', 'products'],
  ads: ['ads'],
  expenses: ['expenses'],
  tax: ['tax']
};

// Storefront realtime event resource -> cached resource families.
const RESOURCE_INVALIDATION: Record<string, string[]> = {
  products: ['products', 'facets', 'inventory', 'deals'],
  categories: ['categories', 'brands', 'facets', 'products'],
  brands: ['categories', 'brands', 'facets', 'products'],
  banners: ['banners', 'facets'],
  settings: ['settings'],
  deals: ['deals'],
  ads: ['ads'],
  reviews: ['reviews', 'products'],
  discounts: ['deals', 'products', 'facets'],
  tax: ['tax'],
  orders: ['orders', 'analytics', 'inventory'],
  notifications: ['notifications'],
  inventory: ['products', 'inventory', 'deals'],
  customers: ['customers'],
  analytics: ['analytics']
};

/**
 * Short-lived, in-memory cache for read-only API calls, with a session-long
 * layer in sessionStorage for public catalog reads (survives F5 reload and
 * disappears when the tab is closed).
 *
 * Realtime events and write requests invalidate only the affected resource
 * families so a cart or wishlist change never flushes the whole catalog.
 */
@Injectable({ providedIn: 'root' })
export class HttpCacheService {
  private entries = new Map<string, CacheEntry>();
  private pending = new Map<string, Observable<HttpEvent<unknown>>>();
  private generation = 0;

  get version(): number {
    return this.generation;
  }

  key(req: HttpRequest<unknown>): string {
    // A different signed-in user or guest order token must never receive
    // another identity's cached body.
    const authHeader = req.headers.get('Authorization');
    const guestToken = req.headers.get('X-Guest-Token');
    const identity = authHeader
      ? `auth:${authHeader}`
      : guestToken
        ? `guestToken:${guestToken}`
        : 'guest';
    return `${req.method} ${req.urlWithParams} ${identity}`;
  }

  peek(key: string): HttpResponse<unknown> | null {
    const entry = this.entries.get(key);
    if (entry) {
      this.touch(key, entry);
      return entry.response;
    }
    if (!this.isPersistentKey(key)) return null;
    const hydrated = this.readSessionEntry(key);
    if (!hydrated) return null;
    this.touch(key, hydrated);
    return hydrated.response;
  }

  isFresh(key: string): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    if (entry.expiresAt > Date.now()) return true;
    // Session-backed public catalog entries stay available until the tab
    // closes so stale data can still paint while it refreshes in the background.
    if (!entry.persistent) this.removeEntry(key);
    return false;
  }

  set(key: string, response: HttpResponse<unknown>, version: number): void {
    // A mutation may have invalidated the cache while this request was in flight.
    if (version !== this.generation) return;
    const url = response.url || this.urlFromKey(key);
    const persistent = response.status === 200 && this.isPublicCatalogUrl(url);
    const entry: CacheEntry = {
      response,
      expiresAt: Date.now() + this.ttlFor(key),
      url,
      persistent
    };
    this.pruneExpired();
    this.touch(key, entry);
    if (persistent) this.writeSessionEntry(key, entry);
  }

  pendingRequest(key: string): Observable<HttpEvent<unknown>> | undefined {
    return this.pending.get(key);
  }

  setPending(key: string, request: Observable<HttpEvent<unknown>>): void {
    this.pending.set(key, request);
  }

  clearPending(key: string): void {
    this.pending.delete(key);
  }

  /** Drops every cached GET and every session-backed entry. */
  clear(): void {
    this.generation += 1;
    this.entries.clear();
    this.pending.clear();
    this.clearSessionEntries();
  }

  /** Invalidates only the resource families affected by a write request. */
  invalidateForMutation(url: string): void {
    const path = this.pathFromUrl(url);
    const segments = path.split('/').filter(Boolean);
    const resource = (segments[2] || '').toLowerCase();
    if (!resource || resource === 'auth') {
      this.clear();
      return;
    }
    const resources = MUTATION_RESOURCES[resource] ?? [resource];
    this.invalidateResourceNames(resources);
  }

  /** Invalidates the cached families for a realtime/storefront resource. */
  invalidateForResource(resource: string): void {
    const clean = (resource || '').toLowerCase();
    if (!clean || clean === 'auth') {
      this.clear();
      return;
    }
    const resources = RESOURCE_INVALIDATION[clean] ?? [clean];
    this.invalidateResourceNames(resources);
  }

  /** Deletes cached entries whose URL contains any of the given path segments. */
  invalidateResourceNames(names: string[]): void {
    const wanted = new Set((names || []).map(name => name.toLowerCase()));
    if (wanted.size === 0) return;
    this.generation += 1;

    for (const key of [...this.entries.keys()]) {
      if (this.keyMatches(key, wanted)) this.removeEntry(key);
    }
    for (const key of [...this.pending.keys()]) {
      if (this.keyMatches(key, wanted)) this.pending.delete(key);
    }
    if (this.canUseSession()) {
      for (const storageKey of this.sessionKeys()) {
        const key = storageKey.slice(SESSION_PREFIX.length);
        if (this.keyMatches(key, wanted)) sessionStorage.removeItem(storageKey);
      }
    }
  }

  private touch(key: string, entry: CacheEntry): void {
    // Re-insert so the most recently used entry sits at the end of the Map.
    this.entries.delete(key);
    this.entries.set(key, entry);
    while (this.entries.size > MAX_ENTRIES) {
      const oldest = this.entries.keys().next().value as string | undefined;
      if (oldest === undefined) break;
      this.removeEntry(oldest);
    }
  }

  private removeEntry(key: string): void {
    const entry = this.entries.get(key);
    this.entries.delete(key);
    if (this.canUseSession() && (entry?.persistent || this.isPersistentKey(key))) {
      sessionStorage.removeItem(SESSION_PREFIX + key);
    }
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [key, entry] of [...this.entries.entries()]) {
      if (!entry.persistent && entry.expiresAt <= now) {
        this.removeEntry(key);
      }
    }
  }

  private isPublicCatalogUrl(url: string): boolean {
    return PUBLIC_CATALOG_URL.test(url) && !NON_PUBLIC_URL.test(url);
  }

  private isPersistentKey(key: string): boolean {
    return this.isPublicCatalogUrl(this.urlFromKey(key));
  }

  private readSessionEntry(key: string): CacheEntry | null {
    if (!this.canUseSession()) return null;
    const storageKey = SESSION_PREFIX + key;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return null;
      const stored = JSON.parse(raw) as StoredCacheEntry;
      if (!stored || typeof stored !== 'object' || stored.status !== 200) {
        sessionStorage.removeItem(storageKey);
        return null;
      }
      const response = new HttpResponse<unknown>({
        body: stored.body,
        status: stored.status,
        statusText: stored.statusText || 'OK',
        url: stored.url
      });
      return {
        response,
        expiresAt: Number(stored.expiresAt) || 0,
        url: stored.url,
        persistent: true
      };
    } catch {
      try { sessionStorage.removeItem(storageKey); } catch {}
      return null;
    }
  }

  private writeSessionEntry(key: string, entry: CacheEntry): void {
    if (!this.canUseSession()) return;
    const storageKey = SESSION_PREFIX + key;
    const payload: StoredCacheEntry = {
      url: entry.url,
      status: entry.response.status,
      statusText: entry.response.statusText,
      body: entry.response.body,
      expiresAt: entry.expiresAt,
      storedAt: Date.now()
    };
    let serialized: string;
    try {
      serialized = JSON.stringify(payload);
    } catch {
      return;
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        sessionStorage.setItem(storageKey, serialized);
        this.enforceSessionLimit(storageKey);
        return;
      } catch {
        // QuotaExceededError: drop the oldest session entries and retry.
        if (!this.evictOldestSessionEntries(storageKey)) return;
      }
    }
  }

  private enforceSessionLimit(currentKey: string): void {
    const keys = this.sessionKeys()
      .filter(key => key !== currentKey)
      .map(key => ({ key, storedAt: this.storedAt(key) }))
      .sort((a, b) => a.storedAt - b.storedAt);
    const overflow = keys.length + 1 - MAX_SESSION_ENTRIES;
    for (let i = 0; i < overflow; i += 1) {
      sessionStorage.removeItem(keys[i].key);
    }
  }

  private evictOldestSessionEntries(protectedKey?: string): boolean {
    const keys = this.sessionKeys()
      .filter(key => key !== protectedKey)
      .map(key => ({ key, storedAt: this.storedAt(key) }))
      .sort((a, b) => a.storedAt - b.storedAt);
    if (keys.length === 0) return false;
    const removeCount = Math.max(1, Math.floor(keys.length / 4));
    for (let i = 0; i < removeCount && i < keys.length; i += 1) {
      sessionStorage.removeItem(keys[i].key);
    }
    return true;
  }

  private storedAt(storageKey: string): number {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return 0;
      return Number((JSON.parse(raw) as StoredCacheEntry).storedAt) || 0;
    } catch {
      return 0;
    }
  }

  private sessionKeys(): string[] {
    if (!this.canUseSession()) return [];
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(SESSION_PREFIX)) keys.push(key);
    }
    return keys;
  }

  private clearSessionEntries(): void {
    if (!this.canUseSession()) return;
    for (const key of this.sessionKeys()) {
      sessionStorage.removeItem(key);
    }
  }

  private canUseSession(): boolean {
    return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
  }

  private urlFromKey(key: string): string {
    const firstSpace = key.indexOf(' ');
    if (firstSpace < 0) return '';
    const rest = key.slice(firstSpace + 1);
    const secondSpace = rest.indexOf(' ');
    return secondSpace >= 0 ? rest.slice(0, secondSpace) : rest;
  }

  private pathFromUrl(url: string): string {
    return (url || '').split('?')[0].split('#')[0];
  }

  private keyMatches(key: string, wanted: Set<string>): boolean {
    const path = this.pathFromUrl(this.urlFromKey(key)).toLowerCase();
    if (!path) return false;
    const segments = path.split('/').filter(Boolean);
    return segments.some(segment => wanted.has(segment));
  }

  /** TTL is deliberately short for mutable admin data and longer for catalog reads. */
  private ttlFor(key: string): number {
    if (/\/(orders|notifications|cart|inventory|customers|refunds|fraud|broadcasts|seo|payment-policies)(\/|\?|$)/i.test(key)) {
      return 60_000;
    }
    if (/\/(products|categories|brands|facets|settings|banners|ads|deals)(\/|\?|$)/i.test(key)) {
      return 5 * 60_000;
    }
    return 2 * 60_000;
  }
}
