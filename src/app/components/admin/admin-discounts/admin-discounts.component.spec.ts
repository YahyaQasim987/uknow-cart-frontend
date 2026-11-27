import { TestBed } from '@angular/core/testing';
import { AdminDiscountsComponent } from './admin-discounts.component';

describe('AdminDiscountsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDiscountsComponent],
    }).compileComponents();
  });

  it('should create admin discounts component', () => {
    const fixture = TestBed.createComponent(AdminDiscountsComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
