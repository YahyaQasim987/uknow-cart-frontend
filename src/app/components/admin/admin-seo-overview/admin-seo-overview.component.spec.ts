import { TestBed } from '@angular/core/testing';
import { AdminSeoOverviewComponent } from './admin-seo-overview.component';

describe('AdminSeoOverviewComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminSeoOverviewComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdminSeoOverviewComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
