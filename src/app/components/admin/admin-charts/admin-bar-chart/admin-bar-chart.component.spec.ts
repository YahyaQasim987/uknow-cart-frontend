import { TestBed } from '@angular/core/testing';
import { AdminBarChartComponent } from './admin-bar-chart.component';

describe('AdminBarChartComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminBarChartComponent],
    }).compileComponents();
  });

  it('should create admin bar chart component', () => {
    const fixture = TestBed.createComponent(AdminBarChartComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
