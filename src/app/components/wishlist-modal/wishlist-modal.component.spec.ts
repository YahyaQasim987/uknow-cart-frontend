import { TestBed } from '@angular/core/testing';
import { WishlistModalComponent } from './wishlist-modal.component';

describe('WishlistModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WishlistModalComponent],
    }).compileComponents();
  });

  it('should create wishlist modal component', () => {
    const fixture = TestBed.createComponent(WishlistModalComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
