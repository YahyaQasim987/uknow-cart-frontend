import { HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

interface CacheEntry {
  response: HttpResponse<unknown>;
  expiresAt: number;
}

/**
 * Short-lived, in-memory cache for read-only API calls.
 *
 * It keeps navigation between already-visited screens instant (dashboard ↔
 * orders, shop page ↔ product), and shares a single network request when two
 * components ask for the same URL at the same time. Realtime events and any
 * write request clear the cache so nobody keeps stale data for long.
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
    // A different signed-in user must never receive another user's cached body.
    const identity = req.headers.get('Authorization') || 'guest';
    return `${req.method} ${req.urlWithParams} ${identity}`;
  }

  peek(key: string): HttpResponse<unknown> | null {
    return this.entries.get(key)?.response || null;
  }

  isFresh(key: string): boolean {
    const entry = this.entries.get(key);
    return Boolean(entry && entry.expiresAt > Date.now());
  }

  set(key: string, response: HttpResponse<unknown>, version: number): void {
    // A mutation may have cleared the cache while this request was in flight.
    if (version !== this.generation) return;
    this.entries.set(key, {
      response,
      expiresAt: Date.now() + this.ttlFor(key)
    });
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

  /** Drops every cached GET. Called after writes and socket refresh events. */
  clear(): void {
    this.generation += 1;
    this.entries.clear();
  }

  /** TTL is deliberately short for mutable admin data and longer for catalog reads. */
  private ttlFor(key: string): number {
    if (/\/(orders|notifications|cart|inventory|customers|refunds|fraud|broadcasts|seo|payment-policies)(\/|\?|$)/i.test(key)) {
      return 60_000;
    }
    if (/\/(products|categories|brands|facets|settings|banners|ads)(\/|\?|$)/i.test(key)) {
      return 5 * 60_000;
    }
    return 2 * 60_000;
  }
}
