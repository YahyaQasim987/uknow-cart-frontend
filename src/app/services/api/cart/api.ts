import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Shopper cart endpoints (server-side cart for signed-in customers). */
@Injectable({ providedIn: 'root' })
export class CartApi extends ApiBase {
  async getCart(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/cart`, { headers: this.getHeaders() }));
  }

  async addCartItem(data: { productId: string; variantId?: string; quantity: number }): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.post<any>(`${this.baseUrl}/cart/items`, data, { headers: this.getHeaders() }));
  }

  async updateCartItem(id: string, quantity: number): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.put<any>(`${this.baseUrl}/cart/items/${encodeURIComponent(id)}`, { quantity }, { headers: this.getHeaders() }));
  }

  async removeCartItem(id: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.delete<any>(`${this.baseUrl}/cart/items/${encodeURIComponent(id)}`, { headers: this.getHeaders() }));
  }

  async clearCustomerCart(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.delete<any>(`${this.baseUrl}/cart`, { headers: this.getHeaders() }));
  }
}
