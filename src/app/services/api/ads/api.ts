import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Ads manager (storefront impressions/clicks and admin moderation). */
@Injectable({ providedIn: 'root' })
export class AdsApi extends ApiBase {
  async getActiveAds(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/ads`)
    );
  }

  async getAdminAds(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/ads/admin/all`, { headers: this.getHeaders() })
    );
  }

  async recordAdImpression(id: string): Promise<any> {
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/ads/${encodeURIComponent(id)}/impression`, {})
    );
  }

  async recordAdClick(id: string): Promise<any> {
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/ads/${encodeURIComponent(id)}/click`, {})
    );
  }

  async createAd(adData: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/ads`, adData, { headers: this.getHeaders() })
    );
  }

  async moderateAd(id: string, status: string, feedback = ''): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(`${this.baseUrl}/ads/${encodeURIComponent(id)}/moderate`, { status, rejectionReason: feedback }, { headers: this.getHeaders() })
    );
  }

  async updateAd(id: string, adData: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/ads/${encodeURIComponent(id)}`, adData, { headers: this.getHeaders() })
    );
  }

  async deleteAd(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/ads/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }
}
