import { HttpInterceptorFn } from '@angular/common/http';
import { HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';

// The dev backend serves media over plain HTTP on port 4000 while the Angular dev
// server runs HTTPS. Rewriting those URLs to same-origin paths (proxied via
// proxy.conf.json) keeps every image/video request on HTTPS and avoids Mixed Content blocks.
const LOCAL_BACKEND_MEDIA_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?=\/uploads\/)/i;

/** Same rewrite as the response interceptor, usable on URLs that are not part of an HTTP response. */
export function normalizeMediaUrl(value: string): string {
  if (typeof value !== 'string') return value;
  return LOCAL_BACKEND_MEDIA_ORIGIN.test(value) ? value.replace(LOCAL_BACKEND_MEDIA_ORIGIN, '') : value;
}

function rewriteMediaUrls(value: unknown): unknown {
  if (typeof value === 'string') {
    return normalizeMediaUrl(value);
  }
  if (Array.isArray(value)) {
    return value.map(rewriteMediaUrls);
  }
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = rewriteMediaUrls(item);
    }
    return result;
  }
  return value;
}

export const mediaUrlInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    map(event => {
      if (event instanceof HttpResponse && event.body && typeof event.body === 'object') {
        // Binary downloads (payment proof images, invoices, etc.) must stay Blobs.
        // Walking them as objects would turn them into plain `{}` and break
        // Angular's responseType: 'blob' contract.
        if (event.body instanceof Blob || event.body instanceof ArrayBuffer) {
          return event;
        }
        return event.clone({ body: rewriteMediaUrls(event.body) });
      }
      return event;
    })
  );
};