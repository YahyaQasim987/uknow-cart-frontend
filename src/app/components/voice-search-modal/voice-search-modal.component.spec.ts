import { TestBed } from '@angular/core/testing';
import { VoiceSearchModalComponent } from './voice-search-modal.component';

describe('VoiceSearchModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VoiceSearchModalComponent],
    }).compileComponents();
  });

  it('should create voice search modal component', () => {
    const fixture = TestBed.createComponent(VoiceSearchModalComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
