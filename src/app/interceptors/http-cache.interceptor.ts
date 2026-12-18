import { HttpEvent, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, finalize, of, shareReplay, tap } from 'rxjs';
import { HttpCacheService } from '../services/http-cache.service';

const NEVER_CACHE = /(\/ads\/[^/]+\/(impression|click)|\/orders\/pricing\/calculate|\/payment-proof|\/private-uploads\/|\/orders\/[^/]+\/(postex\/tracking|courier\/track)|\/auth\/me(\?|$))/i;
const NEVER_INVALIDATE = /(\/ads\/[^/]+\/(impression|click)|\/orders\/pricing\/calculate|\/tax\/calculate)/i;

/**
 * Serves repeated GETs from memory/session storage, returns stale catalog data
 * immediately while refreshing it in the background, and de-duplicates
 * concurrent identical requests. Writes invalidate only the matching resource
 * families instead of flushing the whole cache.
 */
export const httpCacheInterceptor: HttpInterceptorFn = (req, next) => {
  const cache = inject(HttpCacheService);

  if (req.method !== 'GET') {
    return next(req).pipe(
      tap(event => {
        if (event instanceof HttpResponse && !NEVER_INVALIDATE.test(req.url)) {
          cache.invalidateForMutation(req.url);
        }
      })
    );
  }

  if (NEVER_CACHE.test(req.url)) {
    return next(req);
  }

  const key = cache.key(req);
  const cached = cache.peek(key);

  if (cached) {
    if (!cache.isFresh(key)) {
      // Stale-while-revalidate: paint instantly and refresh quietly for the
      // next visit. The background request never shows a loading indicator
      // because the component already has data to render.
      fetchAndCache(req, next, cache).subscribe({
        error: () => {}
      });
    }
    return of(cached.clone());
  }

  return fetchAndCache(req, next, cache);
};

function fetchAndCache(
  req: Parameters<HttpInterceptorFn>[0],
  next: Parameters<HttpInterceptorFn>[1],
  cache: HttpCacheService
): Observable<HttpEvent<unknown>> {
  const key = cache.key(req);
  const inFlight = cache.pendingRequest(key);
  if (inFlight) return inFlight;

  const version = cache.version;
  const request = next(req).pipe(
    tap(event => {
      if (event instanceof HttpResponse) {
        cache.set(key, event, version);
      }
    }),
    finalize(() => cache.clearPending(key)),
    shareReplay({ bufferSize: 1, refCount: false })
  );
  cache.setPending(key, request);
  return request;
}
