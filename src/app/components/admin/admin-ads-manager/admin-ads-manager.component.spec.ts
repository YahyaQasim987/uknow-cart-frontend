import { TestBed } from '@angular/core/testing';
import { AdminAdsManagerComponent } from './admin-ads-manager.component';

describe('AdminAdsManagerComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminAdsManagerComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdminAdsManagerComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
