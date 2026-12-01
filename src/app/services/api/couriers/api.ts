import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

export interface CourierProvider {
  id: string;
  providerKey: string;
  displayName: string;
  enabled: boolean;
  isDefault: boolean;
  apiBaseUrl: string;
  apiKey?: string;
  apiKeySet?: boolean;
  apiKeyPreview?: string;
  authHeader: string;
  authScheme: string;
  bookMethod: string;
  bookPath: string;
  trackMethod: string;
  trackPath: string;
  cancelMethod: string;
  cancelPath: string;
  labelPath: string;
  pickupAddressId: string;
  serviceCode: string;
  defaultWeightKg: number;
  trackingField: string;
  statusField: string;
  eventsField: string;
  labelField: string;
  extraHeaders?: string;
  payloadTemplate: string;
  notes: string;
  configured: boolean;
}

/** Courier provider configuration (Trax, PostEx and future integrations). */
@Injectable({ providedIn: 'root' })
export class CouriersApi extends ApiBase {
  async getCourierProviders(): Promise<{ success: boolean; providers: CourierProvider[] }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<{ success: boolean; providers: CourierProvider[] }>(`${this.baseUrl}/couriers`, { headers: this.getHeaders() })
    );
  }

  async createCourierProvider(payload: Partial<CourierProvider> & { providerKey: string }): Promise<{ success: boolean; provider: CourierProvider }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; provider: CourierProvider }>(`${this.baseUrl}/couriers`, payload, { headers: this.getHeaders() })
    );
  }

  async updateCourierProvider(key: string, payload: Partial<CourierProvider>): Promise<{ success: boolean; provider: CourierProvider }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; provider: CourierProvider }>(`${this.baseUrl}/couriers/${encodeURIComponent(key)}`, payload, { headers: this.getHeaders() })
    );
  }

  async deleteCourierProvider(key: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/couriers/${encodeURIComponent(key)}`, { headers: this.getHeaders() })
    );
  }

  async testCourierProvider(key: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/couriers/${encodeURIComponent(key)}/test`, {}, { headers: this.getHeaders() })
    );
  }
}
