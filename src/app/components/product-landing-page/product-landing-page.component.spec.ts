import { TestBed } from '@angular/core/testing';
import { ProductLandingPageComponent } from './product-landing-page.component';

describe('ProductLandingPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductLandingPageComponent],
    }).compileComponents();
  });

  it('should create product landing page component', () => {
    const fixture = TestBed.createComponent(ProductLandingPageComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
