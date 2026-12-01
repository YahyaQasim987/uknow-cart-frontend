import { TestBed } from '@angular/core/testing';
import { ProductCardSkeletonComponent } from './product-card-skeleton.component';

describe('ProductCardSkeletonComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductCardSkeletonComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(ProductCardSkeletonComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
