import { TestBed } from '@angular/core/testing';
import { WishlistPageComponent } from './wishlist-page.component';

describe('WishlistPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WishlistPageComponent],
    }).compileComponents();
  });

  it('should create wishlist page component', () => {
    const fixture = TestBed.createComponent(WishlistPageComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
