import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CarouselSettings, HeroBannerSlide, PromoCard, TrustIndicator } from '../../../models/product.model';
import { ApiBase } from '../core/api-base';

/** Homepage banners, promo cards, carousel settings and trust indicators. */
@Injectable({ providedIn: 'root' })
export class BannersApi extends ApiBase {
  async getStorefrontBanners(): Promise<{
    success: boolean;
    data: {
      heroBanners: HeroBannerSlide[];
      promoCards: PromoCard[];
      trustIndicators: TrustIndicator[];
      carouselSettings: CarouselSettings;
    };
  }> {
    return firstValueFrom(
      this.http.get<{
        success: boolean;
        data: {
          heroBanners: HeroBannerSlide[];
          promoCards: PromoCard[];
          trustIndicators: TrustIndicator[];
          carouselSettings: CarouselSettings;
        };
      }>(`${this.baseUrl}/banners`)
    );
  }

  async getHeroBanners(): Promise<{ success: boolean; count: number; data: HeroBannerSlide[] }> {
    return firstValueFrom(
      this.http.get<{ success: boolean; count: number; data: HeroBannerSlide[] }>(`${this.baseUrl}/banners/hero`)
    );
  }

  async createHeroBanner(bannerData: Partial<HeroBannerSlide>): Promise<{ success: boolean; data: HeroBannerSlide }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; data: HeroBannerSlide }>(`${this.baseUrl}/banners/hero`, bannerData, { headers: this.getHeaders() })
    );
  }

  async updateHeroBanner(id: string, bannerData: Partial<HeroBannerSlide>): Promise<{ success: boolean; data: HeroBannerSlide | null }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; data: HeroBannerSlide | null }>(`${this.baseUrl}/banners/hero/${encodeURIComponent(id)}`, bannerData, { headers: this.getHeaders() })
    );
  }

  async deleteHeroBanner(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/banners/hero/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async getPromoCards(): Promise<{ success: boolean; count: number; data: PromoCard[] }> {
    return firstValueFrom(
      this.http.get<{ success: boolean; count: number; data: PromoCard[] }>(`${this.baseUrl}/banners/promo`)
    );
  }

  async createPromoCard(promoData: Partial<PromoCard>): Promise<{ success: boolean; data: PromoCard }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; data: PromoCard }>(`${this.baseUrl}/banners/promo`, promoData, { headers: this.getHeaders() })
    );
  }

  async updatePromoCard(id: string, promoData: Partial<PromoCard>): Promise<{ success: boolean; data: PromoCard | null }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; data: PromoCard | null }>(`${this.baseUrl}/banners/promo/${encodeURIComponent(id)}`, promoData, { headers: this.getHeaders() })
    );
  }

  async deletePromoCard(id: string): Promise<any> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<any>(`${this.baseUrl}/banners/promo/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }

  async getCarouselSettings(): Promise<{ success: boolean; data: CarouselSettings }> {
    return firstValueFrom(
      this.http.get<{ success: boolean; data: CarouselSettings }>(`${this.baseUrl}/banners/carousel-settings`)
    );
  }

  async updateCarouselSettings(settings: Partial<CarouselSettings>): Promise<{ success: boolean; data: CarouselSettings }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; data: CarouselSettings }>(`${this.baseUrl}/banners/carousel-settings`, settings, { headers: this.getHeaders() })
    );
  }

  async getTrustIndicators(): Promise<{ success: boolean; count: number; data: TrustIndicator[] }> {
    return firstValueFrom(
      this.http.get<{ success: boolean; count: number; data: TrustIndicator[] }>(`${this.baseUrl}/banners/trust`)
    );
  }

  async createTrustIndicator(data: Partial<TrustIndicator>): Promise<{ success: boolean; data: TrustIndicator }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.post<{ success: boolean; data: TrustIndicator }>(`${this.baseUrl}/banners/trust`, data, { headers: this.getHeaders() })
    );
  }

  async updateTrustIndicator(id: string, data: Partial<TrustIndicator>): Promise<{ success: boolean; data: TrustIndicator | null }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.put<{ success: boolean; data: TrustIndicator | null }>(`${this.baseUrl}/banners/trust/${encodeURIComponent(id)}`, data, { headers: this.getHeaders() })
    );
  }

  async deleteTrustIndicator(id: string): Promise<{ success: boolean; message: string }> {
    await this.ensureAdminToken();
    return firstValueFrom(
      this.http.delete<{ success: boolean; message: string }>(`${this.baseUrl}/banners/trust/${encodeURIComponent(id)}`, { headers: this.getHeaders() })
    );
  }
}
