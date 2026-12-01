import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Fraud radar: blacklisted cities. */
@Injectable({ providedIn: 'root' })
export class FraudApi extends ApiBase {
  async getBlacklistedCities(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/fraud/cities`)
    );
  }

  async addBlacklistedCity(data: { city: string; reason?: string; isHighRisk?: boolean }): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/fraud/cities`, data, { headers: this.getHeaders() })
    );
  }

  async removeBlacklistedCity(city: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/fraud/cities/${encodeURIComponent(city)}`, { headers: this.getHeaders() })
    );
  }
}
