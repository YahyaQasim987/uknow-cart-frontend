import { Injectable } from '@angular/core';

export const GOOGLE_CLIENT_ID = '121936074047-1f5iqf1bcrffirmars4kccle75sf9ojj.apps.googleusercontent.com';
export const FACEBOOK_APP_ID = '1807044977199508';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccounts {
  id: {
    initialize(options: { client_id: string; callback(response: GoogleCredentialResponse): void }): void;
    renderButton(element: HTMLElement, options: Record<string, unknown>): void;
  };
}

interface FacebookLoginResponse {
  authResponse?: { accessToken: string };
  status?: string;
}

interface FacebookSdk {
  init(options: { appId: string; cookie: boolean; xfbml: boolean; version: string }): void;
  login(callback: (response: FacebookLoginResponse) => void, options: { scope: string }): void;
  getLoginStatus(callback: (response: FacebookLoginResponse) => void): void;
}

declare global {
  interface Window {
    google?: { accounts: GoogleAccounts };
    FB?: FacebookSdk;
    fbAsyncInit?: () => void;
  }
}

@Injectable({ providedIn: 'root' })
export class SocialAuthService {

  // Guard: prevent concurrent Facebook requests
  private facebookSignInPending: Promise<string> | null = null;

  // ─── Google Identity Services button ──────────────────────────────────────
  /**
   * Renders Google's official button inside `host`. A real, visible GSI button is
   * required: the click is a genuine user gesture, so the Google popup is never
   * blocked (programmatic clicks and One Tap fallbacks are blocked/suppressed).
   */
  async renderGoogleButton(host: HTMLElement, onCredential: (idToken: string) => void): Promise<void> {
    if (!GOOGLE_CLIENT_ID) {
      throw new Error('Google sign-in needs a Google OAuth Web client ID. Configure it in social-auth.service.ts; website email/password sign-in is available meanwhile.');
    }

    await this.loadScript('google-identity-services', 'https://accounts.google.com/gsi/client');
    const google = window.google;
    if (!google) throw new Error('Google sign-in could not be initialized.');

    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: response => {
        if (response.credential) onCredential(response.credential);
      }
    });

    // The host is a transparent overlay on top of the app's own Google button,
    // so it is sized to the full available width.
    const width = Math.max(180, Math.min(400, host.clientWidth || 240));
    host.replaceChildren();
    google.accounts.id.renderButton(host, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'rectangular',
      text: 'signin_with',
      logo_alignment: 'left',
      width
    });
  }

  // ─── Facebook Access Token ────────────────────────────────────────────────
  facebookAccessToken(): Promise<string> {
    // Return the same promise if a request is already in-flight
    if (this.facebookSignInPending) return this.facebookSignInPending;

    if (!FACEBOOK_APP_ID) {
      return Promise.reject(new Error('Facebook sign-in needs a Facebook app ID. Configure it in social-auth.service.ts; website email/password sign-in is available meanwhile.'));
    }

    this.facebookSignInPending = this._facebookAccessToken().finally(() => {
      this.facebookSignInPending = null;
    });
    return this.facebookSignInPending;
  }

  private async _facebookAccessToken(): Promise<string> {
    // On localhost (or HTTP), modern Chrome FedCM and third-party cookie restrictions break FB.login()
    // causing "Not signed in with the identity provider" / accounts list JSON errors.
    // The direct OAuth dialog popup with facebook-callback.html works reliably in all environments.
    const isLocalhost = typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

    if (isLocalhost) {
      return this.facebookAccessTokenViaPopupRedirect();
    }

    try {
      await this.loadScript('facebook-jssdk', 'https://connect.facebook.net/en_US/sdk.js');
      const facebook = window.FB;
      if (!facebook) throw new Error('Facebook sign-in could not be initialized.');
      facebook.init({ appId: FACEBOOK_APP_ID, cookie: true, xfbml: false, version: 'v22.0' });

      return await new Promise<string>((resolve, reject) => {
        facebook.login(response => {
          const accessToken = response.authResponse?.accessToken;
          if (accessToken) resolve(accessToken);
          else reject(new Error('Facebook sign-in was cancelled or did not return an access token.'));
        }, { scope: 'email,public_profile' });
      });
    } catch {
      // Fallback to direct OAuth popup if JS SDK fails
      return this.facebookAccessTokenViaPopupRedirect();
    }
  }

  // Facebook OAuth popup via manual window (works on HTTP localhost)
  // Uses postMessage so the redirect page can relay the token back without cross-origin issues.
  private facebookAccessTokenViaPopupRedirect(): Promise<string> {
    return new Promise((resolve, reject) => {
      const redirectUri = encodeURIComponent(`${window.location.origin}/facebook-callback.html`);
      const scope = encodeURIComponent('email,public_profile');
      const state = crypto.randomUUID();
      const fbUrl = `https://www.facebook.com/v22.0/dialog/oauth?client_id=${FACEBOOK_APP_ID}&redirect_uri=${redirectUri}&scope=${scope}&response_type=token&state=${state}`;

      const width = 600, height = 700;
      const left = (window.screen.width - width) / 2;
      const top = (window.screen.height - height) / 2;
      const popup = window.open(fbUrl, 'facebook-oauth', `width=${width},height=${height},left=${left},top=${top},scrollbars=yes`);

      if (!popup) {
        reject(new Error('Facebook sign-in popup was blocked. Please allow pop-ups for this site and try again.'));
        return;
      }

      let completed = false;

      // Listen for postMessage from the callback page (same-origin, no cross-origin issue)
      const onMessage = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        if (!event.data || event.data.type !== 'fb-oauth-callback') return;

        cleanup();
        if (event.data.accessToken) {
          resolve(event.data.accessToken as string);
        } else {
          reject(new Error(event.data.error || 'Facebook did not return an access token.'));
        }
      };
      window.addEventListener('message', onMessage);

      // Fallback: poll for popup closed (user cancelled without completing)
      const interval = window.setInterval(() => {
        if (!popup || popup.closed) {
          cleanup();
          if (!completed) reject(new Error('Facebook sign-in was cancelled.'));
        }
      }, 500);

      const cleanup = () => {
        if (completed) return;
        completed = true;
        window.clearInterval(interval);
        window.clearTimeout(timeoutId);
        window.removeEventListener('message', onMessage);
        try { popup?.close(); } catch { /* ignore */ }
      };

      // Timeout after 3 minutes
      const timeoutId = window.setTimeout(() => {
        cleanup();
        reject(new Error('Facebook sign-in timed out. Please try again.'));
      }, 180_000);
    });
  }

  private loadScript(id: string, source: string): Promise<void> {
    if (typeof document === 'undefined') return Promise.reject(new Error('Social sign-in requires a browser.'));
    if (id === 'google-identity-services' && window.google) return Promise.resolve();
    if (id === 'facebook-jssdk' && window.FB) return Promise.resolve();

    const existing = document.getElementById(id) as HTMLScriptElement | null;
    if (existing) {
      return new Promise((resolve, reject) => {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('Could not load the social sign-in provider.')), { once: true });
      });
    }

    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.id = id;
      script.src = source;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load the social sign-in provider.'));
      document.head.appendChild(script);
    });
  }
}
