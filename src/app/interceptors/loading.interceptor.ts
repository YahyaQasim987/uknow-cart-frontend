import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs';
import { LoadingService } from '../services/loading.service';

/**
 * Shows the global buffering wheel for every GET/POST/PUT/PATCH/DELETE call
 * until the backend response (success or failure) arrives.
 */
export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  // Background beacons and the live pricing preview must not flash the overlay.
  if (/\/ads\/[^/]+\/(impression|click)(\?|$)/.test(req.url) || /\/orders\/pricing\/calculate(\?|$)/.test(req.url)) {
    return next(req);
  }

  const loading = inject(LoadingService);
  loading.begin();
  return next(req).pipe(finalize(() => loading.end()));
};
