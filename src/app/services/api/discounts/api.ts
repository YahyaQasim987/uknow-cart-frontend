import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Coupons and product/bulk discount endpoints. */
@Injectable({ providedIn: 'root' })
export class DiscountsApi extends ApiBase {
  async getCoupons(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/discounts/coupons`, { headers: this.getHeaders() })
    );
  }

  async createCoupon(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/discounts/coupons`, data, { headers: this.getHeaders() })
    );
  }

  async deleteCoupon(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/discounts/coupons/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async applyProductDiscount(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/discounts/apply-product`, data, { headers: this.getHeaders() })
    );
  }

  async applyBulkDiscount(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/discounts/apply-bulk`, data, { headers: this.getHeaders() })
    );
  }

  async removeProductDiscount(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/discounts/remove-product`, data, { headers: this.getHeaders() })
    );
  }
}
