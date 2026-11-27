import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StoreService } from '../../services/store.service';
import { VoiceSearchService } from '../../services/voice-search.service';
import { Product } from '../../models/product.model';

@Component({
  selector: 'app-voice-search-modal',
  imports: [CommonModule],
  templateUrl: './voice-search-modal.component.html',
  styleUrl: './voice-search-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:keydown.escape)': 'onEscape()'
  }
})
export class VoiceSearchModalComponent {
  store = inject(StoreService);
  voice = inject(VoiceSearchService);

  onEscape() {
    this.close();
  }

  toggleListening() {
    this.voice.toggleListening();
  }

  switchLanguage(lang: 'en-US' | 'ur-PK') {
    this.voice.setLanguage(lang);
  }

  selectProduct(product: Product) {
    this.voice.closeModal();
    this.store.selectedProduct.set(product);
    this.store.setActiveView('product-detail');
  }

  applySearch() {
    this.voice.applyAndOpenSearch();
  }

  simulate(query: string) {
    this.voice.simulateVoiceQuery(query);
  }

  clear() {
    this.voice.clearTranscript();
  }

  close() {
    this.voice.closeModal();
  }
}
