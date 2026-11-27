import { TestBed } from '@angular/core/testing';
import { AdminAnalyticsComponent } from './admin-analytics.component';

describe('AdminAnalyticsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminAnalyticsComponent],
    }).compileComponents();
  });

  it('should create admin analytics component', () => {
    const fixture = TestBed.createComponent(AdminAnalyticsComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
