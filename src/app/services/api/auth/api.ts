import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

export interface AuthResponse {
  success: boolean;
  message?: string;
  method?: 'website' | 'google' | 'facebook';
  verificationUrl?: string;
  token?: string;
  user?: {
    id: string;
    name: string;
    fullName?: string;
    email: string;
    role: 'admin' | 'customer';
    signupMethod: 'website' | 'google' | 'facebook' | 'unknown';
    status: string;
    phone?: string;
    primaryPhone?: string;
    secondaryPhone?: string;
    whatsappNumber?: string;
    avatar?: string;
    profileImage?: string;
    city?: string;
    address?: string;
    bio?: string;
    bankName?: string;
    bankAccountTitle?: string;
    bankAccountNumber?: string;
    lastLoginAt?: string;
  };
  debugResetToken?: string;
}

/** Authentication, profile and password recovery endpoints. */
@Injectable({ providedIn: 'root' })
export class AuthApi extends ApiBase {
  async register(data: { method: 'website'; name: string; email: string; password: string; phone?: string; city?: string; address?: string }): Promise<AuthResponse> {
    const res = await this.authRequest<AuthResponse>(
      'Website signup',
      '/auth/register',
      () => this.http.post<AuthResponse>(`${this.baseUrl}/auth/register`, data, { observe: 'response' })
    );
    if (res.token) {
      this.tokens.setToken(res.token);
    }
    return res;
  }

  async login(data: { email: string; password: string }): Promise<AuthResponse> {
    const res = await this.authRequest<AuthResponse>(
      'Website login',
      '/auth/login',
      () => this.http.post<AuthResponse>(`${this.baseUrl}/auth/login`, data, { observe: 'response' })
    );
    if (res.token) {
      this.tokens.setToken(res.token);
    }
    return res;
  }

  async oauthLogin(data: ({ method: 'google'; idToken: string } | { method: 'facebook'; accessToken: string }) & { phone?: string; city?: string; address?: string }): Promise<AuthResponse> {
    const res = await this.authRequest<AuthResponse>(
      `${data.method} OAuth login`,
      '/auth/oauth-login',
      () => this.http.post<AuthResponse>(`${this.baseUrl}/auth/oauth-login`, data, { observe: 'response' })
    );
    if (res.token) {
      this.tokens.setToken(res.token);
    }
    return res;
  }

  async resendVerificationEmail(email: string): Promise<{ success: boolean; message: string; verificationUrl?: string }> {
    return this.authRequest(
      'Resend email verification',
      '/auth/resend-verification',
      () => this.http.post<{ success: boolean; message: string; verificationUrl?: string }>(
        `${this.baseUrl}/auth/resend-verification`, { email }, { observe: 'response' }
      )
    );
  }

  async forgotPassword(email: string): Promise<AuthResponse> {
    return this.authRequest(
      'Forgot password',
      '/auth/forgot-password',
      () => this.http.post<AuthResponse>(`${this.baseUrl}/auth/forgot-password`, { email }, { observe: 'response' })
    );
  }

  async resetPassword(data: { token: string; newPassword: string }): Promise<{ success: boolean; message: string }> {
    return this.authRequest(
      'Reset password',
      '/auth/reset-password',
      () => this.http.post<{ success: boolean; message: string }>(
        `${this.baseUrl}/auth/reset-password`, data, { observe: 'response' }
      )
    );
  }

  async changePassword(data: { currentPassword: string; newPassword: string }): Promise<{ success: boolean; message: string }> {
    return this.authRequest(
      'Change password',
      '/auth/change-password',
      () => this.http.post<{ success: boolean; message: string }>(
        `${this.baseUrl}/auth/change-password`, data, { headers: this.getHeaders(), observe: 'response' }
      )
    );
  }

  async getMe(): Promise<{ success: boolean; user: AuthResponse['user'] }> {
    return this.authRequest(
      'Load current user',
      '/auth/me',
      () => this.http.get<{ success: boolean; user: AuthResponse['user'] }>(
        `${this.baseUrl}/auth/me`, { headers: this.getHeaders(), observe: 'response' }
      )
    );
  }

  async updateProfile(data: any): Promise<{ success: boolean; user: AuthResponse['user']; message: string }> {
    return firstValueFrom(
      this.http.put<{ success: boolean; user: AuthResponse['user']; message: string }>(`${this.baseUrl}/auth/profile`, data, { headers: this.getHeaders() })
    );
  }
}
