import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Category and subcategory endpoints. */
@Injectable({ providedIn: 'root' })
export class CategoriesApi extends ApiBase {
  async getCategories(): Promise<any> {
    return firstValueFrom(
      this.http.get<any>(`${this.baseUrl}/categories`)
    );
  }

  async createCategory(data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/categories`, data, { headers: this.getHeaders() })
    );
  }

  async updateCategory(id: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/categories/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async deleteCategory(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/categories/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async createSubcategory(categoryId: string, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<any>(`${this.baseUrl}/categories/${encodeURIComponent(categoryId)}/subcategories`, data, { headers: this.getHeaders() })
    );
  }

  async updateSubcategory(id: string | number, data: any): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<any>(`${this.baseUrl}/categories/subcategories/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async deleteSubcategory(id: string | number): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/categories/subcategories/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }
}
