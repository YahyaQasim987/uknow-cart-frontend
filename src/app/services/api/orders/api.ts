import { Injectable } from '@angular/core';
import { HttpErrorResponse, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Customer and admin order endpoints (checkout, status, payment proofs). */
@Injectable({ providedIn: 'root' })
export class OrdersApi extends ApiBase {
  async calculatePricing(orderPayload: any): Promise<any> {
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/pricing/calculate`, orderPayload)
    );
  }

  async createOrder(orderPayload: any, clientOrderId?: string): Promise<any> {
    let headers = this.getHeaders();
    if (clientOrderId) headers = headers.set('X-Client-Order-Id', clientOrderId);
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders`, orderPayload, { headers })
    );
  }

  async getMyOrders(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/my-orders`, { headers: this.getHeaders() })
    );
  }

  async getCustomerOrder(id: string, guestToken?: string): Promise<any> {
    let headers = this.getHeaders();
    if (guestToken) headers = headers.set('X-Guest-Token', guestToken);
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(id)}`, { headers })
    );
  }

  async cancelCustomerOrder(id: string, reason: string, guestToken?: string): Promise<any> {
    let headers = this.getHeaders();
    if (guestToken) headers = headers.set('X-Guest-Token', guestToken);
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/${encodeURIComponent(id)}/cancel`, { reason }, { headers })
    );
  }

  async submitOrderPaymentProof(orderId: string, proof: {
    adminId: string;
    accountHolderName: string;
    paymentPlatform: string;
    transactionReference: string;
    amount: number;
    image: File;
  }): Promise<any> {
    await this.ensureAuthenticatedToken();
    const body = new FormData();
    body.append('adminId', proof.adminId);
    body.append('accountHolderName', proof.accountHolderName);
    body.append('paymentPlatform', proof.paymentPlatform);
    body.append('transactionReference', proof.transactionReference);
    body.append('amount', String(proof.amount));
    body.append('image', proof.image);
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/payment-proofs`, body, { headers: this.getUploadHeaders() })
    );
  }

  async getOrderPaymentProofImage(orderId: string, proofId: string): Promise<Blob> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.get(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/payment-proofs/${encodeURIComponent(proofId)}/image`, {
        headers: this.getHeaders(),
        responseType: 'blob'
      })
    );
  }

  async reviewOrderPaymentProof(orderId: string, proofId: string, status: 'verified' | 'rejected', reason = ''): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/payment-proofs/${encodeURIComponent(proofId)}/review`,
        { status, reason },
        { headers: this.getHeaders() }
      )
    );
  }

  async confirmOrderAdvancePayment(orderId: string, details: {
    transactionReference?: string;
    accountHolderName?: string;
    paymentPlatform?: string;
    amount?: number;
    note?: string;
  }): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/confirm-advance`,
        details,
        { headers: this.getHeaders() }
      )
    );
  }

  async hideCancelledCustomerOrder(orderId: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.delete<any>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/customer-visibility`,
        { headers: this.getHeaders() }
      )
    );
  }

  async getOrders(query: { status?: string; page?: number; limit?: number; search?: string; city?: string } = {}): Promise<any> {
    await this.ensureAdminToken();
    let params = new HttpParams();
    if (query.status) params = params.set('status', query.status);
    if (query.page) params = params.set('page', query.page);
    if (query.limit) params = params.set('limit', query.limit);
    if (query.search) params = params.set('search', query.search);
    if (query.city) params = params.set('city', query.city);
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders`, { headers: this.getHeaders(), params })
    );
  }

  async updateOrderStatus(id: string, status: string, reason = ''): Promise<any> {
    await this.ensureAdminToken();
    const url = `${this.baseUrl}/orders/${encodeURIComponent(id)}/status`;
    try {
      return await firstValueFrom(
        this.http.patch<any>(url, { status, reason }, { headers: this.getHeaders() })
      );
    } catch (error) {
      const httpError = error instanceof HttpErrorResponse ? error : null;
      console.error('[Orders API] Status update request failed', {
        orderId: id,
        status,
        httpStatus: httpError?.status ?? null,
        url: httpError?.url ?? url,
        response: httpError?.error ?? (error instanceof Error ? error.message : String(error))
      });
      throw error;
    }
  }

  async deleteOrder(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/orders/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }
}
