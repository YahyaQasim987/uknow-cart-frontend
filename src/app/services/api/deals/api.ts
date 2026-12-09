import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';
import { Deal, DealPayload } from '../../../models/deal.model';

/** Bundle deals: public storefront list plus admin management. */
@Injectable({ providedIn: 'root' })
export class DealsApi extends ApiBase {
  async getDeals(placement?: string): Promise<{ success: boolean; deals: Deal[] }> {
    const query = placement ? `?placement=${encodeURIComponent(placement)}` : '';
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/deals${query}`));
  }

  async getAdminDeals(): Promise<{ success: boolean; deals: Deal[] }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/deals/admin`, { headers: this.getHeaders() })
    );
  }

  async createDeal(payload: DealPayload): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/deals`, payload, { headers: this.getHeaders() })
    );
  }

  async updateDeal(id: string, payload: DealPayload): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/deals/${encodeURIComponent(id)}`, payload, { headers: this.getHeaders() })
    );
  }

  async setDealStatus(id: string, isActive: boolean): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(
        `${this.baseUrl}/deals/${encodeURIComponent(id)}/status`,
        { isActive },
        { headers: this.getHeaders() }
      )
    );
  }

  async deleteDeal(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/deals/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async addDealToCart(dealId: string, quantity = 1): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/cart/deals`, { dealId, quantity }, { headers: this.getHeaders() })
    );
  }
}
