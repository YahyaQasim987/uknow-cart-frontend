import { TestBed } from '@angular/core/testing';
import { AdminSidebarComponent } from './admin-sidebar.component';

describe('AdminSidebarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminSidebarComponent],
    }).compileComponents();
  });

  it('should create admin sidebar component', () => {
    const fixture = TestBed.createComponent(AdminSidebarComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
