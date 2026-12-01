import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Sales tax slabs and FBR tax calculation. */
@Injectable({ providedIn: 'root' })
export class TaxApi extends ApiBase {
  async getTaxSlabs(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/tax/slabs`)
    );
  }

  async updateTaxSlab(id: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/tax/slabs/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async calculateTax(payload: any): Promise<any> {
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/tax/calculate`, payload)
    );
  }
}
