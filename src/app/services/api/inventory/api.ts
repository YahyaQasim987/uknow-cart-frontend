import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Stock levels and manual stock adjustments. */
@Injectable({ providedIn: 'root' })
export class InventoryApi extends ApiBase {
  async getInventoryLevels(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/inventory/levels`, { headers: this.getHeaders() })
    );
  }

  async adjustInventory(payload: { productId: string; adjustment: number; reason: string; variantId?: string }): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/inventory/adjust`, payload, { headers: this.getHeaders() })
    );
  }
}
