import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Payment status / review endpoints for orders. */
@Injectable({ providedIn: 'root' })
export class PaymentsApi extends ApiBase {
  async updateOrderPaymentStatus(orderId: string, payload: {
    paymentStatus: 'pending' | 'partially_paid' | 'paid' | 'failed' | 'refunded' | 'reversed' | 'disputed';
    reference?: string;
    reason: string;
    verifiedManually?: boolean;
  }): Promise<{ success: boolean; orderId: string; paymentStatus: string; orderStatus: string; paymentReview: boolean }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<{ success: boolean; orderId: string; paymentStatus: string; orderStatus: string; paymentReview: boolean }>(
        `${this.baseUrl}/payments/orders/${encodeURIComponent(orderId)}/status`,
        payload,
        { headers: this.getHeaders() }
      )
    );
  }

  async releaseOrderPaymentReview(orderId: string): Promise<{ success: boolean; orderId: string; orderStatus: string; paymentReview: boolean }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; orderId: string; orderStatus: string; paymentReview: boolean }>(
        `${this.baseUrl}/payments/orders/${encodeURIComponent(orderId)}/release-review`,
        {},
        { headers: this.getHeaders() }
      )
    );
  }
}
