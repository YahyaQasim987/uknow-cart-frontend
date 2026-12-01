import { TestBed } from '@angular/core/testing';
import { InFeedAdCardComponent } from './in-feed-ad-card.component';

describe('InFeedAdCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InFeedAdCardComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(InFeedAdCardComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
