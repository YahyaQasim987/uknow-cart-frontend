import { TestBed } from '@angular/core/testing';
import { AdminBroadcastComponent } from './admin-broadcast.component';

describe('AdminBroadcastComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminBroadcastComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdminBroadcastComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
