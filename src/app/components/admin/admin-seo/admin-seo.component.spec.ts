import { TestBed } from '@angular/core/testing';
import { AdminSeoComponent } from './admin-seo.component';

describe('AdminSeoComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminSeoComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdminSeoComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
