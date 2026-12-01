import { TestBed } from '@angular/core/testing';
import { AdminReviewsComponent } from './admin-reviews.component';

describe('AdminReviewsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminReviewsComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdminReviewsComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
