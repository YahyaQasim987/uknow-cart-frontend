import { TestBed } from '@angular/core/testing';
import { AdSlotComponent } from './ad-slot.component';

describe('AdSlotComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdSlotComponent],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdSlotComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
