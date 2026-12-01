import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** In-app notification endpoints. */
@Injectable({ providedIn: 'root' })
export class NotificationsApi extends ApiBase {
  async getNotifications(): Promise<{ success: boolean; notifications: any[] }> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.get<{ success: boolean; notifications: any[] }>(`${this.baseUrl}/notifications`, { headers: this.getHeaders() })
    );
  }

  async markNotificationRead(id: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.patch<any>(`${this.baseUrl}/notifications/${encodeURIComponent(id)}/read`, {}, { headers: this.getHeaders() })
    );
  }

  async markAllNotificationsRead(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.patch<any>(`${this.baseUrl}/notifications/read-all`, {}, { headers: this.getHeaders() })
    );
  }

  async deleteNotification(id: string): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/notifications/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async clearNotifications(): Promise<any> {
    await this.ensureAuthenticatedToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/notifications`, { headers: this.getHeaders() })
    );
  }
}
