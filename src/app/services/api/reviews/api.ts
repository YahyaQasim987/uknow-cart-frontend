import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Product reviews (public, moderation and submission). */
@Injectable({ providedIn: 'root' })
export class ReviewsApi extends ApiBase {
  async getReviews(productId?: string): Promise<any> {
    const url = productId
      ? `${this.baseUrl}/reviews/product/${encodeURIComponent(productId)}`
      : `${this.baseUrl}/reviews`;
    return firstValueFrom(this.http.get<any>(url));
  }

  async getAdminReviews(status: 'all' | 'pending' | 'approved' | 'rejected' = 'pending'): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.get<any>(
        `${this.baseUrl}/reviews/admin/all?status=${encodeURIComponent(status)}`,
        { headers: this.getHeaders() }
      )
    );
  }

  async moderateReview(id: string, status: 'pending' | 'approved' | 'rejected'): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.patch<any>(
        `${this.baseUrl}/reviews/${encodeURIComponent(id)}/moderate`,
        { status },
        { headers: this.getHeaders() }
      )
    );
  }

  async submitReview(review: FormData): Promise<any> {
    return firstValueFrom(
      this.http.post<any>(
        `${this.baseUrl}/reviews`,
        review,
        { headers: this.getUploadHeaders() }
      )
    );
  }
}
