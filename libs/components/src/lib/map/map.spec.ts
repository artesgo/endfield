import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Map } from './map';

describe('Map', () => {
  let fixture: ComponentFixture<Map>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Map],
    }).compileComponents();

    fixture = TestBed.createComponent(Map);
    fixture.detectChanges();
  });

  it('renders the map SVG', () => {
    const svg = fixture.nativeElement.querySelector('svg') as SVGSVGElement;
    const path = svg?.querySelector('path');

    expect(svg).not.toBeNull();
    expect(svg.getAttribute('viewBox')).toBe('0 0 480 480');
    expect(path?.getAttribute('fill')).toBe('#808');
  });
});
