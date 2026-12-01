import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Brand endpoints. */
@Injectable({ providedIn: 'root' })
export class BrandsApi extends ApiBase {
  async getBrands(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/brands`)
    );
  }

  async createBrand(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/brands`, data, { headers: this.getHeaders() })
    );
  }

  async updateBrand(id: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/brands/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async deleteBrand(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/brands/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }
}
