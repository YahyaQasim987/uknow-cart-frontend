import { TestBed } from '@angular/core/testing';
import { ClientReviewsModalComponent } from './client-reviews-modal.component';

describe('ClientReviewsModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClientReviewsModalComponent],
    }).compileComponents();
  });

  it('should create client reviews modal component', () => {
    const fixture = TestBed.createComponent(ClientReviewsModalComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
