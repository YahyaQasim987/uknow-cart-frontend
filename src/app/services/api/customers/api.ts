import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Customer directory (admin). */
@Injectable({ providedIn: 'root' })
export class CustomersApi extends ApiBase {
  async getCustomers(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/customers`, { headers: this.getHeaders() })
    );
  }
}
