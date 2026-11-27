import { TestBed } from '@angular/core/testing';
import { AdminAreaChartComponent } from './admin-area-chart.component';

describe('AdminAreaChartComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminAreaChartComponent],
    }).compileComponents();
  });

  it('should create admin area chart component', () => {
    const fixture = TestBed.createComponent(AdminAreaChartComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
