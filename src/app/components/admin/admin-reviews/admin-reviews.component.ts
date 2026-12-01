import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../../services/api.service';
import { StoreService } from '../../../services/store.service';
import { RealtimeService } from '../../../services/realtime.service';

type ReviewStatus = 'pending' | 'approved' | 'rejected';
type ReviewFilter = 'all' | ReviewStatus;

interface AdminReview {
  id: string;
  productId: string;
  productName: string;
  userName: string;
  userCity: string;
  rating: number;
  comment: string;
  date: string;
  videoUrl: string;
  videoThumbnail?: string;
  videoDuration?: number;
  status: ReviewStatus;
}

@Component({
  selector: 'app-admin-reviews',
  imports: [CommonModule],
  templateUrl: './admin-reviews.component.html',
  styleUrl: './admin-reviews.component.css'
})
export class AdminReviewsComponent {
  private api = inject(ApiService);
  private realtime = inject(RealtimeService);
  store = inject(StoreService);

  reviews = signal<AdminReview[]>([]);
  statusFilter = signal<ReviewFilter>('pending');
  isLoading = signal<boolean>(false);
  moderatingReviewId = signal<string | null>(null);

  constructor() {
    void this.loadReviews();
    this.realtime.adminDataChanged
      .pipe(takeUntilDestroyed())
      .subscribe(() => void this.loadReviews());
  }

  async loadReviews() {
    this.isLoading.set(true);
    try {
      const response = await this.api.getAdminReviews(this.statusFilter());
      if (!response?.success || !Array.isArray(response.reviews)) {
        throw new Error('The backend returned an invalid reviews response.');
      }
      this.reviews.set(response.reviews.map((review: any) => ({
        id: String(review.id),
        productId: review.productId || review.product_id || '',
        productName: review.productName || review.product_name || '',
        userName: review.userName || review.user_name || 'Verified Buyer',
        userCity: review.userCity || review.user_city || 'Pakistan',
        rating: Number(review.rating) || 5,
        comment: review.comment || '',
        date: review.date || review.created_at || '',
        videoUrl: review.videoUrl || review.video_url || '',
        videoThumbnail: review.videoThumbnail || review.video_thumbnail || '',
        videoDuration: Number(review.videoDuration || review.video_duration) || undefined,
        status: review.status || 'pending'
      })));
    } catch (error) {
      console.error('[Reviews API] Failed to load admin reviews', error);
      this.store.addNotification(
        'Client Reviews Unavailable',
        this.getErrorMessage(error, 'Reviews could not be loaded from the backend.')
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  async setReviewStatus(review: AdminReview, status: ReviewStatus) {
    this.moderatingReviewId.set(review.id);
    try {
      const response = await this.api.moderateReview(review.id, status);
      if (!response?.success) {
        throw new Error(response?.message || 'The review status could not be updated.');
      }
      this.reviews.update(items => items.map(item =>
        item.id === review.id ? { ...item, status } : item
      ));
      this.store.addNotification(
        'Review Moderated',
        status === 'approved'
          ? `The review for ${review.productName || 'this product'} is now visible on its product page.`
          : `Review status changed to ${status}.`
      );
    } catch (error) {
      console.error('[Reviews API] Failed to moderate review', error);
      this.store.addNotification('Review Update Failed', this.getErrorMessage(error, 'The review status could not be updated.'));
    } finally {
      this.moderatingReviewId.set(null);
    }
  }

  onStatusFilterChange(event: Event) {
    this.statusFilter.set((event.target as HTMLSelectElement).value as ReviewFilter);
    void this.loadReviews();
  }

  private getErrorMessage(error: unknown, fallback: string): string {
    const apiMessage = (error as { error?: { message?: string } })?.error?.message;
    return apiMessage || (error instanceof Error ? error.message : fallback);
  }
}
