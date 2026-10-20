import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Menu } from './menu';
import { MenuService } from './menu.service';

// shortcut: shared state is tested directly; the close button binding is not exercised. Add a DOM test if that wiring changes.
describe('Menu', () => {
  let component: Menu;
  let fixture: ComponentFixture<Menu>;
  let menuService: MenuService;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Menu],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Menu);
    component = fixture.componentInstance;
    menuService = TestBed.inject(MenuService);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  it('stays hidden while the shared menu state is closed', () => {
    expect(fixture.nativeElement.querySelector('.page')).toBeNull();
    expect(fixture.nativeElement.querySelector('ef-map')).toBeNull();
  });

  it('renders the map and menu actions when opened', () => {
    menuService.showMenu.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.page')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('ef-map svg')).not.toBeNull();
    expect(component.showMenu()).toBe(true);
  });

  it('hides the menu when the shared state closes', () => {
    menuService.showMenu.set(true);
    fixture.detectChanges();

    menuService.showMenu.set(false);
    fixture.detectChanges();

    expect(component.showMenu()).toBe(false);
    expect(fixture.nativeElement.querySelector('.page')).toBeNull();
  });

  it('navigates with the router', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.navigate('/ui/essence');

    expect(navigate).toHaveBeenCalledWith(['/ui/essence']);
  });
});
