import { TestBed } from '@angular/core/testing';
import { DealFeedCardComponent } from './deal-feed-card.component';

describe('DealFeedCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DealFeedCardComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(DealFeedCardComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
