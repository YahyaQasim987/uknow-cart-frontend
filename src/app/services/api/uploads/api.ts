import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiBase } from '../core/api-base';

/** Multipart uploads (entity images, variant images, refund receipts). */
@Injectable({ providedIn: 'root' })
export class UploadsApi extends ApiBase {
  async uploadVariantImage(productId: string, variantId: string, image: File): Promise<{ success: boolean; url: string; message: string }> {
    const formData = new FormData();
    formData.append('image', image);
    return firstValueFrom(
      this.http.post<{ success: boolean; url: string; message: string }>(
        `${this.baseUrl}/uploads/products/${encodeURIComponent(productId)}/variants/${encodeURIComponent(variantId)}/image`,
        formData,
        { headers: this.getUploadHeaders() }
      )
    );
  }

  async uploadImage(entity: 'products' | 'categories' | 'subcategories' | 'brands' | 'banners' | 'promo-cards', id: string, variant: 'image' | 'desktop' | 'tablet' | 'mobile', image: File): Promise<{ success: boolean; url: string; message: string }> {
    const formData = new FormData();
    formData.append('image', image);
    return firstValueFrom(
      this.http.post<{ success: boolean; url: string; message: string }>(
        `${this.baseUrl}/uploads/${entity}/${encodeURIComponent(id)}/${variant}`,
        formData,
        { headers: this.getUploadHeaders() }
      )
    );
  }

  async uploadRefundReceipt(refundId: string, image: File): Promise<{ success: boolean; url: string }> {
    await this.ensureAdminToken();
    const formData = new FormData();
    formData.append('image', image);
    return firstValueFrom(
      this.http.post<{ success: boolean; url: string }>(
        `${this.baseUrl}/uploads/refunds/${encodeURIComponent(refundId)}/receipt`,
        formData,
        { headers: this.getUploadHeaders() }
      )
    );
  }
}
