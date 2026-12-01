import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Store settings endpoints. */
@Injectable({ providedIn: 'root' })
export class SettingsApi extends ApiBase {
  async getSettings(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/settings`)
    );
  }

  async updateSettings(settings: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/settings`, settings, { headers: this.getHeaders() })
    );
  }
}
