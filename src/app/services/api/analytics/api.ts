import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Admin analytics overview and sales reporting. */
@Injectable({ providedIn: 'root' })
export class AnalyticsApi extends ApiBase {
  async getAnalyticsOverview(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/analytics/overview`, { headers: this.getHeaders() })
    );
  }

  async getSalesAnalytics(period = '365d'): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/analytics/sales?period=${encodeURIComponent(period)}`, { headers: this.getHeaders() })
    );
  }
}
