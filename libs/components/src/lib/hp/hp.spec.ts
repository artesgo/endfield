import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Hp } from './hp';

describe('Hp', () => {
  let fixture: ComponentFixture<Hp>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Hp],
    }).compileComponents();

    fixture = TestBed.createComponent(Hp);
    fixture.detectChanges();
  });

  it('renders its content', () => {
    expect(fixture.nativeElement.textContent?.trim()).toBe('Components works!');
  });
});
