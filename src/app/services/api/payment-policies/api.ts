import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

export interface AdvancePaymentPolicy {
  productAdvanceEnabled: boolean;
  productAdvanceType: 'percentage' | 'fixed';
  productAdvanceValue: number | null;
  deliveryAdvanceEnabled: boolean;
  deliveryAdvanceType: 'percentage' | 'fixed';
  deliveryAdvanceValue: number | null;
  applyDeliveryAdvanceToUrgent: boolean;
}

export interface CityAdvancePaymentPolicy extends AdvancePaymentPolicy {
  id?: string;
  cityName: string;
  isActive: boolean;
}

/** Global and per-city advance payment policies. */
@Injectable({ providedIn: 'root' })
export class PaymentPoliciesApi extends ApiBase {
  async getPaymentPolicies(): Promise<{
    success: boolean;
    adminId: string;
    globalPolicy: AdvancePaymentPolicy;
    cityPolicies: CityAdvancePaymentPolicy[];
  }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<{
        success: boolean;
        adminId: string;
        globalPolicy: AdvancePaymentPolicy;
        cityPolicies: CityAdvancePaymentPolicy[];
      }>(`${this.baseUrl}/payment-policies`, { headers: this.getHeaders() })
    );
  }

  async updateGlobalPaymentPolicy(payload: Partial<AdvancePaymentPolicy>): Promise<{ success: boolean; message: string; globalPolicy: AdvancePaymentPolicy }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; message: string; globalPolicy: AdvancePaymentPolicy }>(
        `${this.baseUrl}/payment-policies`,
        payload,
        { headers: this.getHeaders() }
      )
    );
  }

  async saveCityPaymentPolicy(payload: Partial<CityAdvancePaymentPolicy>): Promise<{ success: boolean; message: string; cityPolicy: CityAdvancePaymentPolicy }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; message: string; cityPolicy: CityAdvancePaymentPolicy }>(
        `${this.baseUrl}/payment-policies/cities`,
        payload,
        { headers: this.getHeaders() }
      )
    );
  }

  async deleteCityPaymentPolicy(id: string): Promise<{ success: boolean; message: string }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<{ success: boolean; message: string }>(
        `${this.baseUrl}/payment-policies/cities/${encodeURIComponent(id)}`,
        { headers: this.getHeaders() }
      )
    );
  }
}
