import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** SEO control center: entities, redirects, image alts, robots, audit, keywords. */
@Injectable({ providedIn: 'root' })
export class SeoApi extends ApiBase {
  async getSeoEntities(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/seo/admin/entities`, { headers: this.getHeaders() })
    );
  }

  async updateSeoEntity(id: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/seo/entities/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async getSeoRedirects(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/seo/admin/redirects`, { headers: this.getHeaders() })
    );
  }

  async createSeoRedirect(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/seo/redirects`, data, { headers: this.getHeaders() })
    );
  }

  async deleteSeoRedirect(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/seo/redirects/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async updateSeoRedirect(id: string, isActive: boolean): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(`${this.baseUrl}/seo/redirects/${encodeURIComponent(id)}`, { isActive }, { headers: this.getHeaders() })
    );
  }

  async getSeoImageAlts(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/seo/images`, { headers: this.getHeaders() }));
  }

  async saveSeoImageAlt(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.put<any>(`${this.baseUrl}/seo/images/${encodeURIComponent(data.id)}`, data, { headers: this.getHeaders() }));
  }

  async getSeoRobotsConfig(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/seo/robots`, { headers: this.getHeaders() }));
  }

  async updateSeoRobotsConfig(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.put<any>(`${this.baseUrl}/seo/robots`, data, { headers: this.getHeaders() }));
  }

  async getSeoAuditIssues(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/seo/audit`, { headers: this.getHeaders() }));
  }

  async updateSeoAuditIssue(id: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.patch<any>(`${this.baseUrl}/seo/audit/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() }));
  }

  async getSeoKeywords(): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.get<any>(`${this.baseUrl}/seo/keywords`, { headers: this.getHeaders() }));
  }

  async createSeoKeyword(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.post<any>(`${this.baseUrl}/seo/keywords`, data, { headers: this.getHeaders() }));
  }

  async deleteSeoKeyword(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(this.http.delete<any>(`${this.baseUrl}/seo/keywords/${encodeURIComponent(id)}`, { headers: this.getHeaders() }));
  }
}
