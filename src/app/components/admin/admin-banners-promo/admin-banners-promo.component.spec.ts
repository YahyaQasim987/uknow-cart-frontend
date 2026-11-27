import { TestBed } from '@angular/core/testing';
import { AdminBannersPromoComponent } from './admin-banners-promo.component';

describe('AdminBannersPromoComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminBannersPromoComponent],
    }).compileComponents();
  });

  it('should create admin banners promo component', () => {
    const fixture = TestBed.createComponent(AdminBannersPromoComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
