import { TestBed } from '@angular/core/testing';
import { ShopPageComponent } from './shop-page.component';

describe('ShopPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ShopPageComponent],
    }).compileComponents();
  });

  it('should create shop page component', () => {
    const fixture = TestBed.createComponent(ShopPageComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
