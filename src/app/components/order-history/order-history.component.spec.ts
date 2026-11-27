import { TestBed } from '@angular/core/testing';
import { OrderHistoryComponent } from './order-history.component';

describe('OrderHistoryComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderHistoryComponent],
    }).compileComponents();
  });

  it('should create order history component', () => {
    const fixture = TestBed.createComponent(OrderHistoryComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
