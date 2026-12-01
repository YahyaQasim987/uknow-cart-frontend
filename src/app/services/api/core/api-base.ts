import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpResponse } from '@angular/common/http';
import { firstValueFrom, Observable } from 'rxjs';

const TOKEN_KEY = 'uknow_jwt_token';
const LEGACY_TOKEN_KEY = 'uknow_auth_token';

/**
 * Single source of truth for the JWT token.
 * Every feature API module reads/writes the same store, so a sign-in performed
 * through any module is visible to all of them (and to the \`ApiService\` facade).
 */
@Injectable({ providedIn: 'root' })
export class AuthTokenStore {
  readonly token = signal<string | null>(this.loadStoredToken());

  private loadStoredToken(): string | null {
    if (typeof window !== 'undefined') {
      try {
        return localStorage.getItem(TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY);
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  setToken(jwt: string | null): void {
    this.token.set(jwt);
    if (typeof window !== 'undefined') {
      try {
        if (jwt) {
          localStorage.setItem(TOKEN_KEY, jwt);
          localStorage.removeItem(LEGACY_TOKEN_KEY);
        } else {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(LEGACY_TOKEN_KEY);
        }
      } catch (e) {}
    }
  }
}

/**
 * Shared plumbing for the per-feature API classes:
 * base URL, JSON/auth headers and the auth guards used before protected calls.
 */
export abstract class ApiBase {
  protected readonly http = inject(HttpClient);
  protected readonly tokens = inject(AuthTokenStore);
  protected readonly baseUrl = '/api/v1';

  protected getHeaders(): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    const currentToken = this.tokens.token();
    if (currentToken) {
      headers = headers.set('Authorization', `Bearer ${currentToken}`);
    }
    return headers;
  }

  /** Headers for multipart uploads (lets the browser set the boundary). */
  protected getUploadHeaders(): HttpHeaders {
    return this.getHeaders().delete('Content-Type');
  }

  protected async authRequest<
    T extends {
      success?: boolean;
      message?: string;
      method?: string;
      token?: string;
      verificationUrl?: string;
      user?: { id?: string; role?: string; signupMethod?: string };
    }
  >(
    operation: string,
    path: string,
    request: () => Observable<HttpResponse<T>>
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;

    try {
      const response = await firstValueFrom(request());
      const body = response.body;
      if (!body) {
        throw new Error(`${operation} returned an empty response.`);
      }
      return body;
    } catch (error) {
      const httpError = error instanceof HttpErrorResponse ? error : null;
      const responseBody = httpError?.error;
      const serverMessage = responseBody && typeof responseBody === 'object' &&
        'message' in responseBody && typeof responseBody.message === 'string'
        ? responseBody.message
        : typeof responseBody === 'string' ? responseBody.slice(0, 500) : undefined;
      console.error(`[Auth API] ${operation} failed`, {
        status: httpError?.status ?? null,
        statusText: httpError?.statusText ?? null,
        url: httpError?.url ?? url,
        requestId: httpError?.headers.get('X-Request-Id') ?? undefined,
        serverMessage,
        errorName: error instanceof Error ? error.name : 'UnknownError',
        errorMessage: error instanceof Error ? error.message : String(error),
        likelyBackendUnavailable: httpError?.status === 0
      });
      throw error;
    }
  }

  protected async ensureAuthenticatedToken(): Promise<void> {
    if (!this.tokens.token()) throw new Error('Sign in before using this operation.');
  }

  // Admin requests must use the token from an explicit sign-in.
  protected async ensureAdminToken(): Promise<void> {
    await this.ensureAuthenticatedToken();
  }
}
