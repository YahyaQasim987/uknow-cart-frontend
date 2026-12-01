import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Wishlist endpoints. */
@Injectable({ providedIn: 'root' })
export class WishlistApi extends ApiBase {
  async getWishlist(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/wishlist`, { headers: this.getHeaders() }));
  }

  async addWishlistItem(productId: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.post<any>(`${this.baseUrl}/wishlist/items`, { productId }, { headers: this.getHeaders() }));
  }

  async removeWishlistItem(productId: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(this.http.delete<any>(`${this.baseUrl}/wishlist/items/${encodeURIComponent(productId)}`, { headers: this.getHeaders() }));
  }
}
