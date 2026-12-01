import { TestBed } from '@angular/core/testing';
import { AdminExpenseCalculatorComponent } from './admin-expense-calculator.component';

describe('AdminExpenseCalculatorComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminExpenseCalculatorComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdminExpenseCalculatorComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
