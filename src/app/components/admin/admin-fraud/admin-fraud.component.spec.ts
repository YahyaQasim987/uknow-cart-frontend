import { TestBed } from '@angular/core/testing';
import { AdminFraudComponent } from './admin-fraud.component';

describe('AdminFraudComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminFraudComponent],
    }).compileComponents();
  });

  it('should create admin fraud component', () => {
    const fixture = TestBed.createComponent(AdminFraudComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
