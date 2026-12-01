import { Injectable } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Shipment booking / tracking endpoints (PostEx and generic couriers). */
@Injectable({ providedIn: 'root' })
export class ShipmentsApi extends ApiBase {
  async preparePostExShipment(orderId: string): Promise<{ success: boolean; shipment: Record<string, unknown> }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; shipment: Record<string, unknown> }>(
        `${this.baseUrl}/orders/${encodeURIComponent(orderId)}/postex/prepare`,
        {},
        { headers: this.getHeaders() }
      )
    );
  }

  async bookPostExShipment(orderId: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/postex/book`, {}, { headers: this.getHeaders() })
    );
  }

  async trackPostExShipment(orderId: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/postex/tracking`, { headers: this.getHeaders() })
    );
  }

  async getPostExLabel(orderId: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/postex/label`, { headers: this.getHeaders() })
    );
  }

  async previewOrderShipment(orderId: string, provider?: string): Promise<any> {
    await this.ensureAdminToken();
    const params = provider ? new HttpParams().set('provider', provider) : undefined;
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/courier/preview`, { headers: this.getHeaders(), params })
    );
  }

  async bookOrderShipment(orderId: string, provider?: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/courier/book`, { provider }, { headers: this.getHeaders() })
    );
  }

  async trackOrderShipment(orderId: string, provider?: string): Promise<any> {
    await this.ensureAdminToken();
    const params = provider ? new HttpParams().set('provider', provider) : undefined;
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/courier/track`, { headers: this.getHeaders(), params })
    );
  }

  async cancelOrderShipment(orderId: string, reason = ''): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/courier/cancel`, { reason }, { headers: this.getHeaders() })
    );
  }

  async getOrderShipmentLabel(orderId: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/orders/${encodeURIComponent(orderId)}/courier/label`, { headers: this.getHeaders() })
    );
  }

  async assignOrderCourier(id: string, courierPartner: string, trackingNumber: string, note = ''): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(`${this.baseUrl}/orders/${encodeURIComponent(id)}/courier`, { courierPartner, trackingNumber, note }, { headers: this.getHeaders() })
    );
  }
}
