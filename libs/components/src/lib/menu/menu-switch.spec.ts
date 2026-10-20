import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MenuSwitch } from './menu-switch';
import { MenuService } from './menu.service';

// shortcut: shared state is tested directly; the open button binding is not exercised. Add a DOM test if that wiring changes.
describe('MenuSwitch', () => {
  let component: MenuSwitch;
  let fixture: ComponentFixture<MenuSwitch>;
  let menuService: MenuService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MenuSwitch],
    }).compileComponents();

    fixture = TestBed.createComponent(MenuSwitch);
    component = fixture.componentInstance;
    menuService = TestBed.inject(MenuService);
    fixture.detectChanges();
  });

  it('shows the open control while the menu is closed', () => {
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;

    expect(button.textContent?.trim()).toBe('open');
  });

  it('hides itself when the shared menu opens', () => {
    menuService.showMenu.set(true);
    fixture.detectChanges();

    expect(component.showMenu()).toBe(true);
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
