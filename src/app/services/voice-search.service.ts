import { Injectable, inject, signal, computed } from '@angular/core';
import { StoreService } from './store.service';
import { Product, ProductCategory } from '../models/product.model';

export interface VoiceCommand {
  keyword: string;
  actionName: string;
  category?: ProductCategory;
  view?: 'store' | 'product-detail' | 'cart' | 'wishlist' | 'checkout' | 'admin' | 'order-history' | 'search';
}

@Injectable({
  providedIn: 'root'
})
export class VoiceSearchService {
  private store = inject(StoreService);

  // Core reactive signals
  isListening = signal<boolean>(false);
  transcript = signal<string>('');
  interimTranscript = signal<string>('');
  audioLevel = signal<number>(0); // 0 to 100 volume level for animated waves
  selectedLanguage = signal<'en-US' | 'ur-PK'>('en-US');
  isSupported = signal<boolean>(true);
  statusMessage = signal<string>('Ready to listen');
  lastDetectedCommand = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  // Private references
  private recognition: any = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private microphoneStream: MediaStream | null = null;
  private animationFrameId: number | null = null;
  private autoCloseTimer: any = null;

  // Matching products based on current live transcript or store search query
  liveMatches = computed<Product[]>(() => {
    const q = (this.transcript() || this.interimTranscript() || this.store.searchQuery() || '').trim().toLowerCase();
    if (!q) return [];

    const products = this.store.products();
    return products.filter(p => {
      const matchName = (p.name || '').toLowerCase().includes(q);
      const matchBrand = p.brand && (p.brand || '').toLowerCase().includes(q);
      const matchCategory = (p.category || '').toLowerCase().includes(q);
      const matchSub = p.subCategory && (p.subCategory || '').toLowerCase().includes(q);
      const matchSku = p.sku && (p.sku || '').toLowerCase().includes(q);
      const matchTags = p.tags && p.tags.some(t => (t || '').toLowerCase().includes(q));
      const matchVariants = p.variants && p.variants.some(v => 
        (v.name && v.name.toLowerCase().includes(q)) || (v.color && (v.color || '').toLowerCase().includes(q))
      );
      return matchName || matchBrand || matchCategory || matchSub || matchSku || matchTags || matchVariants;
    });
  });

  constructor() {
    this.checkBrowserSupport();
  }

  private checkBrowserSupport() {
    if (typeof window === 'undefined') {
      this.isSupported.set(false);
      return;
    }

    const SpeechRecognition = (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
                              (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      this.isSupported.set(false);
      this.statusMessage.set('Web Speech API not supported in this browser. Quick query buttons available below.');
    } else {
      this.isSupported.set(true);
    }
  }

  /**
   * Starts listening for spoken voice query from the microphone
   */
  startListening(language?: 'en-US' | 'ur-PK') {
    if (language) {
      this.selectedLanguage.set(language);
    } else if (this.store.language() === 'ur') {
      this.selectedLanguage.set('ur-PK');
    }

    this.errorMessage.set(null);
    this.lastDetectedCommand.set(null);
    this.interimTranscript.set('');
    this.transcript.set('');

    if (typeof window === 'undefined') return;

    const SpeechRecognition = (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition ||
                              (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      this.isSupported.set(false);
      this.statusMessage.set('Voice recognition unsupported. Select a simulated sample query.');
      return;
    }

    try {
      // Abort any existing instance
      if (this.recognition) {
        try {
          this.recognition.abort();
        } catch {
          // ignore
        }
      }

      this.recognition = new SpeechRecognition();
      this.recognition.lang = this.selectedLanguage();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;

      this.recognition.onstart = () => {
        this.isListening.set(true);
        this.statusMessage.set('Listening... Speak now');
        this.initAudioVisualizer();
      };

      this.recognition.onresult = (event: any) => {
        let interimText = '';
        let finalText = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const res = event.results[i];
          if (res.isFinal) {
            finalText += res[0].transcript;
          } else {
            interimText += res[0].transcript;
          }
        }

        if (interimText) {
          this.interimTranscript.set(interimText);
          // Real-time hands-free progressive search filtering
          this.store.searchQuery.set(interimText.trim());
        }

        if (finalText) {
          const clean = finalText.trim();
          this.transcript.set(clean);
          this.interimTranscript.set('');
          this.processRecognizedSpeech(clean);
        }
      };

      this.recognition.onerror = (event: any) => {
        const err = event.error;
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          this.errorMessage.set('Microphone access was denied. Please allow microphone permissions in your browser.');
          this.statusMessage.set('Microphone permission blocked');
        } else if (err === 'no-speech') {
          this.statusMessage.set('No speech detected. Please speak closer to your microphone.');
        } else {
          this.errorMessage.set(`Voice error: ${err}`);
        }
        this.stopAudioVisualizer();
        this.isListening.set(false);
      };

      this.recognition.onend = () => {
        this.isListening.set(false);
        this.stopAudioVisualizer();
        if (!this.errorMessage()) {
          this.statusMessage.set('Speech captured');
        }
      };

      this.recognition.start();
    } catch (e: any) {
      this.isListening.set(false);
      this.errorMessage.set('Could not initialize microphone: ' + (e?.message || 'Unknown error'));
    }
  }

  /**
   * Stops listening and finalizes the search
   */
  stopListening() {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
    }
    this.isListening.set(false);
    this.stopAudioVisualizer();

    const finalQuery = this.transcript() || this.interimTranscript();
    if (finalQuery.trim()) {
      this.processRecognizedSpeech(finalQuery.trim());
    }
  }

  /**
   * Toggles listening on or off
   */
  toggleListening() {
    if (this.isListening()) {
      this.stopListening();
    } else {
      this.startListening();
    }
  }

  /**
   * Switches language between English and Urdu and restarts recognition if currently listening
   */
  setLanguage(lang: 'en-US' | 'ur-PK') {
    this.selectedLanguage.set(lang);
    if (this.isListening()) {
      this.stopListening();
      setTimeout(() => this.startListening(lang), 200);
    }
  }

  /**
   * Translates spoken phrase into action, category navigation, or filtered catalog search
   */
  processRecognizedSpeech(phrase: string) {
    const text = phrase.toLowerCase().trim();
    if (!text) return;

    // 1. Navigation / Category Commands
    if (text.includes('watch') || text.includes('ghari') || text.includes('timepiece') || text.includes('horology')) {
      this.lastDetectedCommand.set('Category: Watches & Timepieces');
      this.store.activeCategory.set('watches');
      this.store.searchQuery.set(text.replace(/show|display|open|me|watches|watch/gi, '').trim());
      this.store.addNotification('Voice Command ⌚', 'Navigating to Haute Horology collection.');
      this.scheduleAutoApply();
      return;
    }

    if (text.includes('jewelry') || text.includes('jewellery') || text.includes('gold') || text.includes('bangle') || text.includes('diamond') || text.includes('ring')) {
      this.lastDetectedCommand.set('Category: Fine Joaillerie');
      this.store.activeCategory.set('jewelry');
      this.store.searchQuery.set(text.replace(/show|display|open|me|jewelry|jewellery/gi, '').trim());
      this.store.addNotification('Voice Command ✨', 'Navigating to Fine Joaillerie collection.');
      this.scheduleAutoApply();
      return;
    }

    if (text.includes('perfume') || text.includes('fragrance') || text.includes('oud') || text.includes('attar') || text.includes('saffron') || text.includes('scent')) {
      this.lastDetectedCommand.set('Category: Rare Perfumery');
      this.store.activeCategory.set('fragrances');
      this.store.searchQuery.set(text.replace(/show|display|open|me|perfumes|perfume|fragrance/gi, '').trim());
      this.store.addNotification('Voice Command 🌸', 'Navigating to Rare Perfumery & Extrait collection.');
      this.scheduleAutoApply();
      return;
    }

    if (text.includes('apparel') || text.includes('clothes') || text.includes('clothing') || text.includes('coat') || text.includes('cashmere') || text.includes('wool') || text.includes('kapray')) {
      this.lastDetectedCommand.set('Category: Sartorial Couture');
      this.store.activeCategory.set('apparel');
      this.store.searchQuery.set(text.replace(/show|display|open|me|clothes|apparel/gi, '').trim());
      this.store.addNotification('Voice Command 🧥', 'Navigating to Sartorial Cashmere & Couture.');
      this.scheduleAutoApply();
      return;
    }

    if (text.includes('electronic') || text.includes('speaker') || text.includes('sound') || text.includes('audio') || text.includes('headphone')) {
      this.lastDetectedCommand.set('Category: Audiophile Acoustics');
      this.store.activeCategory.set('electronics');
      this.store.searchQuery.set(text.replace(/show|display|open|me|electronics/gi, '').trim());
      this.store.addNotification('Voice Command 🎧', 'Navigating to Audiophile Acoustics.');
      this.scheduleAutoApply();
      return;
    }

    // 2. Clear / Reset Commands
    if (text === 'clear' || text === 'reset' || text === 'clear search' || text === 'show all' || text === 'all products' || text === 'sab dikhao') {
      this.lastDetectedCommand.set('Reset: Full Catalog');
      this.store.searchQuery.set('');
      this.store.activeCategory.set('all');
      this.store.setActiveView('store');
      this.transcript.set('');
      this.interimTranscript.set('');
      this.store.addNotification('Voice Reset 🔄', 'Catalog filters cleared.');
      this.closeModal();
      return;
    }

    // 3. View Switcher Commands
    if (text.includes('cart') || text.includes('bag') || text.includes('shopping bag') || text.includes('tokri')) {
      this.lastDetectedCommand.set('View: Shopping Bag');
      this.store.setActiveView('cart');
      this.closeModal();
      return;
    }

    if (text.includes('order') || text.includes('history') || text.includes('track') || text.includes('tracking')) {
      this.lastDetectedCommand.set('View: Order History');
      this.store.setActiveView('order-history');
      this.closeModal();
      return;
    }

    if (text.includes('checkout') || text.includes('buy now')) {
      this.lastDetectedCommand.set('View: Checkout');
      this.store.setActiveView('checkout');
      this.closeModal();
      return;
    }

    // 4. Standard Product Search Term Filtering
    this.store.searchQuery.set(phrase);
    this.lastDetectedCommand.set(`Filtered for: "${phrase}"`);
    this.scheduleAutoApply();
  }

  /**
   * Applies current voice query to store and opens search results view
   */
  applyAndOpenSearch(query?: string) {
    const q = query || this.transcript() || this.interimTranscript() || this.store.searchQuery();
    if (q.trim()) {
      this.store.searchQuery.set(q.trim());
      this.store.openSearchPage(q.trim());
    } else {
      this.store.openSearchPage();
    }
    this.closeModal();
  }

  /**
   * Allows simulated query submission for quick testing or when mic is disabled
   */
  simulateVoiceQuery(query: string) {
    this.transcript.set(query);
    this.interimTranscript.set('');
    this.statusMessage.set(`Simulated voice: "${query}"`);
    this.processRecognizedSpeech(query);
  }

  clearTranscript() {
    this.transcript.set('');
    this.interimTranscript.set('');
    this.store.searchQuery.set('');
    this.lastDetectedCommand.set(null);
  }

  closeModal() {
    this.stopListening();
    this.store.isVoiceModalOpen.set(false);
  }

  private scheduleAutoApply() {
    if (this.autoCloseTimer) {
      clearTimeout(this.autoCloseTimer);
    }
    // Auto apply after 2.5s of silence so user can review live matches
    this.autoCloseTimer = setTimeout(() => {
      if (this.store.isVoiceModalOpen()) {
        this.applyAndOpenSearch();
      }
    }, 2800);
  }

  /**
   * Initializes real-time audio visualizer via Web Audio API
   */
  private initAudioVisualizer() {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.startSimulatedAudioLevel();
      return;
    }

    navigator.mediaDevices.getUserMedia({ audio: true })
      .then(stream => {
        this.microphoneStream = stream;
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.audioContext = new AudioCtx();
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 64;
        const source = this.audioContext.createMediaStreamSource(stream);
        source.connect(this.analyser);

        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const updateLevel = () => {
          if (!this.isListening() || !this.analyser) {
            this.audioLevel.set(0);
            return;
          }

          this.analyser.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < bufferLength; i++) {
            sum += dataArray[i];
          }
          const average = sum / bufferLength;
          // Scale to 0-100
          const normalized = Math.min(100, Math.round((average / 128) * 100));
          this.audioLevel.set(normalized);

          this.animationFrameId = requestAnimationFrame(updateLevel);
        };

        updateLevel();
      })
      .catch(() => {
        // Fallback to rhythmic pulse simulation if audio stream cannot be accessed directly
        this.startSimulatedAudioLevel();
      });
  }

  private startSimulatedAudioLevel() {
    let tick = 0;
    const interval = setInterval(() => {
      if (!this.isListening()) {
        this.audioLevel.set(0);
        clearInterval(interval);
        return;
      }
      tick++;
      const val = 30 + Math.sin(tick * 0.5) * 25 + Math.random() * 20;
      this.audioLevel.set(Math.round(val));
    }, 100);
  }

  private stopAudioVisualizer() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.microphoneStream) {
      this.microphoneStream.getTracks().forEach(track => track.stop());
      this.microphoneStream = null;
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      try {
        this.audioContext.close();
      } catch {
        // ignore
      }
      this.audioContext = null;
    }
    this.audioLevel.set(0);
  }
}
