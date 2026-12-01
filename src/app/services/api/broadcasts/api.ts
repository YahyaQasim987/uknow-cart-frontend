import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Push broadcaster: audiences and broadcast messages. */
@Injectable({ providedIn: 'root' })
export class BroadcastsApi extends ApiBase {
  async getBroadcasts(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/broadcasts`, { headers: this.getHeaders() })
    );
  }

  async getBroadcastAudienceCounts(): Promise<{ success: boolean; counts: Record<string, number> }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<{ success: boolean; counts: Record<string, number> }>(
        `${this.baseUrl}/broadcasts/audiences`,
        { headers: this.getHeaders() }
      )
    );
  }

  async sendBroadcast(data: {
    title: string;
    message: string;
    audience: string;
    audienceLabel: string;
    priority: 'normal' | 'high' | 'urgent';
    imageUrl?: string;
    actionText?: string;
    actionUrl?: string;
  }): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/broadcasts`, data, { headers: this.getHeaders() })
    );
  }

  async deleteBroadcast(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/broadcasts/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }
}
