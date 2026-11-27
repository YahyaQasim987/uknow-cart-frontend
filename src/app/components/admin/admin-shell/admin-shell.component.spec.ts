import { TestBed } from '@angular/core/testing';
import { AdminShellComponent } from './admin-shell.component';

describe('AdminShellComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminShellComponent],
    }).compileComponents();
  });

  it('should create admin shell component', () => {
    const fixture = TestBed.createComponent(AdminShellComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
