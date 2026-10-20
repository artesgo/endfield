import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MenuService } from '../menu/menu.service';
import { Ui } from './ui';

describe('Ui', () => {
  let fixture: ComponentFixture<Ui>;
  let menuService: MenuService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Ui],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Ui);
    menuService = TestBed.inject(MenuService);
    fixture.detectChanges();
  });

  it('shows and hides the menu from the shared state', () => {
    expect(fixture.nativeElement.querySelector('ef-menu .page')).toBeNull();

    menuService.showMenu.set(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('ef-menu .page')).not.toBeNull();

    menuService.showMenu.set(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('ef-menu .page')).toBeNull();
  });
});
