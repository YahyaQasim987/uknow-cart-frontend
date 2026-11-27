import { Component, inject, signal, computed, effect, ElementRef, ViewChild, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { ProductReview } from '../../models/product.model';

@Component({
  selector: 'app-client-reviews-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './client-reviews-modal.component.html',
  styleUrl: './client-reviews-modal.component.css'
})
export class ClientReviewsModalComponent implements OnDestroy {
  store = inject(StoreService);

  @ViewChild('cameraVideoRef') cameraVideoRef?: ElementRef<HTMLVideoElement>;
  @ViewChild('fileInputRef') fileInputRef?: ElementRef<HTMLInputElement>;

  // Tab: 'watch' (Browse Video Reviews) or 'submit' (Submit 30s Video Review)
  activeTab = signal<'watch' | 'submit'>('watch');

  // Purchased products list
  purchasedProducts = computed(() => this.store.getPurchasedProducts());

  // Filter & Selected Product for review
  selectedProductId = signal<string>('');

  // Video State
  videoMode = signal<'file' | 'camera'>('file');
  videoFile = signal<File | null>(null);
  videoPreviewUrl = signal<string | null>(null);
  videoDuration = signal<number>(0); // in seconds
  videoError = signal<string | null>(null);
  videoSuccessMessage = signal<string | null>(null);

  // Live Camera Recording
  isRecording = signal<boolean>(false);
  recordingSecondsLeft = signal<number>(30);
  private mediaStream: MediaStream | null = null;
  private mediaRecorder: any = null;
  private recordedChunks: Blob[] = [];
  private countdownInterval: any = null;

  // Review Form Details
  authorName = signal<string>('');
  authorCity = signal<string>('Karachi');
  reviewComment = signal<string>('');
  reviewRating = signal<number>(5);

  // Verification Search (if user wants to look up purchase by Order ID / phone)
  manualOrderQuery = signal<string>('');
  verificationStatus = signal<'idle' | 'verified' | 'not-found'>('idle');

  // Toggle for expanding full product list when a piece is already pre-selected
  showChangeProductSelector = signal<boolean>(false);

  constructor() {
    // Sync pre-selected product if modal opened from order or product page
    effect(() => {
      const isOpen = this.store.isFeedbackOpen();
      const target = this.store.reviewTargetProduct();
      if (isOpen && target) {
        this.selectedProductId.set(target.id);
        this.activeTab.set('submit');
        this.showChangeProductSelector.set(false);
      } else if (isOpen && !this.selectedProductId() && this.purchasedProducts().length > 0) {
        this.selectedProductId.set(this.purchasedProducts()[0].product.id);
      }
    });

    // Sync default user name if available
    effect(() => {
      const u = this.store.currentUser();
      if (u && !this.authorName()) {
        this.authorName.set(u.name);
      }
    });
  }

  // Selected product object
  selectedProduct = computed(() => {
    const id = this.selectedProductId();
    if (!id) return null;
    return this.store.products().find(p => p.id === id || p.id.replace(/^prod-/i, '') === id.replace(/^prod-/i, '')) || null;
  });

  // Check if current user has purchased the selected product
  isProductPurchased = computed(() => {
    const id = this.selectedProductId();
    if (!id) return false;
    return this.store.hasPurchasedProduct(id);
  });

  // Check if user has ANY verified purchase in the store
  hasAnyPurchasedProducts = computed(() => {
    return this.purchasedProducts().length > 0;
  });

  selectProduct(productId: string) {
    this.selectedProductId.set(productId);
    this.videoError.set(null);
    this.showChangeProductSelector.set(false);
  }

  setRating(r: number) {
    this.reviewRating.set(r);
  }

  /**
   * Handle Video File Upload with strict 30-second duration check
   */
  handleVideoFileUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];
    this.releaseVideoPreview();
    this.videoFile.set(null);
    this.videoDuration.set(0);
    this.videoError.set(null);
    this.videoSuccessMessage.set(null);

    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      this.videoError.set('Sirf video files allow hain (MP4, WebM, MOV).');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      this.videoError.set('Review video 50 MB se chhoti honi chahiye.');
      return;
    }

    const tempVideo = document.createElement('video');
    tempVideo.preload = 'metadata';
    const blobUrl = URL.createObjectURL(file);
    tempVideo.src = blobUrl;

    tempVideo.onloadedmetadata = () => {
      URL.revokeObjectURL(blobUrl);
      const duration = tempVideo.duration;

      if (!Number.isFinite(duration) || duration <= 0 || duration > 30.5) {
        this.videoError.set(
          `Video duration ${Number.isFinite(duration) ? `${duration.toFixed(1)} seconds` : 'could not be read'} hai. 30-second limit ke andar video select karein.`
        );
        this.videoFile.set(null);
        this.releaseVideoPreview();
        this.videoDuration.set(0);
        if (this.fileInputRef) {
          this.fileInputRef.nativeElement.value = '';
        }
        return;
      }

      const verifiedDuration = Math.round(duration * 10) / 10;
      this.videoDuration.set(verifiedDuration);
      this.videoFile.set(file);
      this.videoSuccessMessage.set(`✓ Video Verified: ${verifiedDuration} seconds (Acceptable: <= 30s).`);
      this.videoPreviewUrl.set(URL.createObjectURL(file));
    };

    tempVideo.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      this.videoError.set('Could not read video metadata. Please try another video file.');
      this.videoFile.set(null);
      this.videoDuration.set(0);
    };
  }

  private releaseVideoPreview() {
    const previewUrl = this.videoPreviewUrl();
    if (previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previewUrl);
    this.videoPreviewUrl.set(null);
  }

  /**
   * Live Camera Recording with 30s Countdown Timer
   */
  async startLiveCamera() {
    this.videoError.set(null);
    this.videoSuccessMessage.set(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.videoError.set('Camera access is not supported on this browser. Please use file upload.');
      return;
    }

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 720 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: true
      });

      if (this.cameraVideoRef) {
        this.cameraVideoRef.nativeElement.srcObject = this.mediaStream;
        this.cameraVideoRef.nativeElement.play();
      }

      this.recordedChunks = [];
      const mimeType = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4'
      ].find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error('This browser cannot record MP4 or WebM video.');
      this.mediaRecorder = new MediaRecorder(this.mediaStream, { mimeType });

      this.mediaRecorder.ondataavailable = (e: any) => {
        if (e.data && e.data.size > 0) {
          this.recordedChunks.push(e.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        const recordedType = (this.mediaRecorder.mimeType || mimeType).split(';')[0];
        const extension = recordedType === 'video/mp4' ? 'mp4' : 'webm';
        const blob = new Blob(this.recordedChunks, { type: recordedType });
        const file = new File([blob], `client-review-${Date.now()}.${extension}`, { type: recordedType });
        this.releaseVideoPreview();
        this.videoFile.set(file);
        this.videoPreviewUrl.set(URL.createObjectURL(file));

        const duration = 30 - this.recordingSecondsLeft();
        this.videoDuration.set(Math.max(1, duration));
        this.videoSuccessMessage.set(`✓ Live Video Recorded: ${duration}s (Max 30s).`);
        this.stopCameraStream();
      };

      this.mediaRecorder.start();
      this.isRecording.set(true);
      this.recordingSecondsLeft.set(30);

      // 30-Second Countdown Timer
      clearInterval(this.countdownInterval);
      this.countdownInterval = setInterval(() => {
        const left = this.recordingSecondsLeft() - 1;
        this.recordingSecondsLeft.set(left);

        // Auto-stop precisely at 0 seconds (30s max limit)
        if (left <= 0) {
          this.stopLiveRecording();
        }
      }, 1000);

    } catch (err: any) {
      this.videoError.set('Camera or microphone permission denied: ' + (err.message || 'Error accessing media'));
      this.stopCameraStream();
    }
  }

  stopLiveRecording() {
    clearInterval(this.countdownInterval);
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.isRecording.set(false);
  }

  private stopCameraStream() {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }
    clearInterval(this.countdownInterval);
    this.isRecording.set(false);
  }

  clearVideo() {
    this.stopCameraStream();
    this.videoFile.set(null);
    this.releaseVideoPreview();
    this.videoDuration.set(0);
    this.videoError.set(null);
    this.videoSuccessMessage.set(null);
    if (this.fileInputRef) {
      this.fileInputRef.nativeElement.value = '';
    }
  }

  /**
   * Verify purchase with Order ID or Phone number
   */
  verifyManualOrder() {
    const q = this.manualOrderQuery().trim().toLowerCase();
    if (!q) return;

    const matched = this.store.orders().find(o => 
      o.id.toLowerCase().includes(q) || 
      o.customer.phone.includes(q) || 
      o.customer.email.toLowerCase().includes(q)
    );

    if (matched && matched.items.length > 0) {
      this.verificationStatus.set('verified');
      this.selectedProductId.set(matched.items[0].product.id);
      this.authorName.set(matched.customer.name);
      this.authorCity.set(matched.customer.city);
      this.store.addNotification('Purchase Verified ✓', `Found order #${matched.id} for ${matched.customer.name}. You may now post your review.`);
    } else {
      this.verificationStatus.set('not-found');
      this.store.addNotification('No Order Found', 'No verified purchase matched this Order ID or phone number.');
    }
  }

  // Submission loading state
  isSubmittingReview = signal<boolean>(false);

  /**
   * Submit Client Video Review — calls backend API for persistence + moderation
   */
  async submitVideoReview() {
    if (this.isSubmittingReview()) return;
    this.videoError.set(null);

    const product = this.selectedProduct();
    if (!product) {
      this.videoError.set('Please select which product you are reviewing.');
      return;
    }

    // FINAL CHECK: Must be verified purchase
    if (!this.store.hasPurchasedProduct(product.id)) {
      this.videoError.set('Aap ne ye product purchase nahi ki. Sirf verified buyers review de sakte hain.');
      return;
    }

    // Video is mandatory
    const videoFile = this.videoFile();
    if (!videoFile) {
      this.videoError.set('Video review is mandatory! Please upload or record a 30-second video.');
      return;
    }

    // 30 seconds limit check
    const duration = this.videoDuration();
    if (duration > 30.5) {
      this.videoError.set(`Video exceeds 30 seconds (${duration}s)! 30 second se zyada wali video accept nahi hogi.`);
      return;
    }

    const name = this.authorName().trim() || 'Verified Connoisseur';
    const city = this.authorCity().trim() || 'Pakistan';
    const comment = this.reviewComment().trim();

    if (!comment) {
      this.videoError.set('Please provide a brief description / comment of your experience.');
      return;
    }

    const thumb = product.images?.[0] || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80';

    this.isSubmittingReview.set(true);

    // Submit to backend (requires auth + delivered order verification)
    const result = await this.store.submitVideoReviewToBackend({
      productId: product.id,
      productName: product.name,
      rating: this.reviewRating(),
      comment,
      userName: name,
      videoFile,
      videoThumbnail: thumb,
      videoDuration: duration || 25,
      userCity: city
    });

    this.isSubmittingReview.set(false);

    if (!result.success) {
      this.videoError.set(result.message);
      return;
    }

    // Reset, close modal and navigate directly to product's landing page
    this.clearVideo();
    this.reviewComment.set('');
    this.activeTab.set('watch');
    this.close();
    this.store.openProductPage(product);
  }

  openVideoLightbox(review: ProductReview) {
    this.store.openVideoPlayer(review);
  }

  close() {
    this.stopCameraStream();
    this.store.isFeedbackOpen.set(false);
    this.store.reviewTargetProduct.set(null);
  }

  ngOnDestroy() {
    this.clearVideo();
  }
}
