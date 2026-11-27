import { TestBed } from '@angular/core/testing';
import { AuthModalComponent } from './auth-modal.component';

describe('AuthModalComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthModalComponent],
    }).compileComponents();
  });

  it('should create auth modal component', () => {
    const fixture = TestBed.createComponent(AuthModalComponent);
    const component = fixture.componentInstance;
    expect(component).toBeTruthy();
  });
});
