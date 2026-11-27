import { Injectable, computed, signal } from '@angular/core';

/**
 * Global API activity tracker.
 *
 * Every HTTP request increments the pending counter through the loading
 * interceptor. The buffering wheel only appears when a request is still
 * running after a short delay, so fast responses never cause a flicker.
 */
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private pendingCount = signal(0);
  private overlayVisible = signal(false);
  private showTimer: ReturnType<typeof setTimeout> | null = null;

  readonly pending = computed(() => this.pendingCount());
  readonly isLoading = computed(() => this.pendingCount() > 0);
  readonly showOverlay = computed(() => this.overlayVisible() && this.pendingCount() > 0);
  readonly label = signal('Please wait…');

  begin(label?: string) {
    this.pendingCount.update(count => count + 1);
    if (label) this.label.set(label);
    if (this.pendingCount() === 1) {
      if (this.showTimer) clearTimeout(this.showTimer);
      this.showTimer = setTimeout(() => {
        this.showTimer = null;
        if (this.pendingCount() > 0) this.overlayVisible.set(true);
      }, 120);
    }
  }

  end() {
    this.pendingCount.update(count => Math.max(0, count - 1));
    if (this.pendingCount() === 0) {
      if (this.showTimer) {
        clearTimeout(this.showTimer);
        this.showTimer = null;
      }
      this.overlayVisible.set(false);
    }
  }
}
