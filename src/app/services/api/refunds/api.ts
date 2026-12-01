import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

export interface RefundWorkflow {
  id: string;
  orderId: string;
  provider: 'bank_transfer' | 'easypaisa' | 'jazzcash' | 'other';
  amount: number;
  destinationHint?: string;
  status: 'requested' | 'under_review' | 'approved' | 'rejected' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'manually_refunded';
  providerReference?: string;
  paymentReference?: string;
  paymentTransactionId?: string;
  reason?: string;
  notes?: string;
  refundMethod?: string;
  refundDate?: string;
  adminNotes?: string;
  proofUrl?: string;
  createdAt: string;
  updatedAt: string;
}

/** Customer refund requests and the admin refund workflow. */
@Injectable({ providedIn: 'root' })
export class RefundsApi extends ApiBase {
  async requestCustomerRefund(orderId: string, reason: string): Promise<{ success: boolean; refund: RefundWorkflow }> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; refund: RefundWorkflow }>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/refunds/request`,
        { reason },
        { headers: this.getHeaders() }
      )
    );
  }

  async getOrderRefunds(orderId: string): Promise<{ success: boolean; refunds: RefundWorkflow[] }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<{ success: boolean; refunds: RefundWorkflow[] }>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/refunds`,
        { headers: this.getHeaders() }
      )
    );
  }

  async createOrderRefund(orderId: string, payload: {
    provider: RefundWorkflow['provider'];
    amount: number;
    destinationHint?: string;
    notes?: string;
  }): Promise<{ success: boolean; refund: RefundWorkflow; message: string }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; refund: RefundWorkflow; message: string }>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/refunds`,
        payload,
        { headers: this.getHeaders() }
      )
    );
  }

  async updateOrderRefund(orderId: string, refundId: string, payload: {
    status: RefundWorkflow['status'];
    providerReference?: string;
    notes?: string;
    refundMethod?: string;
    refundDate?: string;
    adminNotes?: string;
    proofUrl?: string;
    confirmManualRefund?: boolean;
  }): Promise<{ success: boolean; refund: RefundWorkflow; message: string }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<{ success: boolean; refund: RefundWorkflow; message: string }>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/refunds/${encodeURIComponent(refundId)}`,
        payload,
        { headers: this.getHeaders() }
      )
    );
  }
}
