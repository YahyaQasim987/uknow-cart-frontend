import { TestBed } from '@angular/core/testing';
import { FeaturedCarouselComponent } from './featured-carousel.component';

describe('FeaturedCarouselComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FeaturedCarouselComponent],
    }).compileComponents();
  });

  it('should create featured carousel component', () => {
    const fixture = TestBed.createComponent(FeaturedCarouselComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
