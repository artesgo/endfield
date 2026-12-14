import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes as publicRoutes } from '../../index';
import { Essence } from '../essence/essence';
import { Factory } from '../factory/factory';
import { Foundry } from '../foundry/foundry';
import { Shell } from '../shell/shell';
import { KitShowcase } from '../ui-kit/showcase/showcase';
import { routes } from './routes';
import { Ui } from './ui';

describe('ui routes', () => {
  it('exports the routes from the public API', () => {
    expect(publicRoutes).toBe(routes);
  });

  it('wraps the tool routes in the shell navigation', () => {
    const shell = routes.find((route) => route.path === '');

    expect(shell?.component).toBe(Shell);

    const children = shell?.children ?? [];

    expect(children.find((route) => route.path === '')).toMatchObject({ redirectTo: 'essence', pathMatch: 'full' });
    expect(children.find((route) => route.path === 'essence')?.component).toBe(Essence);
    expect(children.find((route) => route.path === 'kit')?.component).toBe(KitShowcase);
    expect(children.find((route) => route.path === 'factory')?.component).toBe(Factory);
    expect(children.find((route) => route.path === 'foundry')?.component).toBe(Foundry);
  });

  it('keeps the menu overlay route', () => {
    expect(routes.find((route) => route.path === 'ui')?.component).toBe(Ui);
  });

  it('resolves the empty path to the essence view', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });

    const harness = await RouterTestingHarness.create('/');

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Essence Farm Solver');
  });

  it('renders the global navigation with the active route marked', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });

    const harness = await RouterTestingHarness.create('/factory');
    const shell = harness.routeNativeElement as HTMLElement;
    const links = Array.from(shell.querySelectorAll('.global-nav a')) as HTMLAnchorElement[];

    expect(shell.querySelector('h1')?.textContent).toContain('Factory Operations');
    expect(links.map((link) => link.textContent?.trim())).toEqual([
      'Endfield',
      'Essence',
      'UI Kit',
      'Factory',
      'Foundry',
    ]);
    expect(links.find((link) => link.textContent?.includes('Factory'))?.classList.contains('active')).toBe(true);
  });

  it('resolves the foundry path to the top-down factory game', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });

    const harness = await RouterTestingHarness.create('/foundry');

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Foundry');
    expect(harness.routeNativeElement?.querySelector('canvas')).not.toBeNull();
  });

  it('resolves the ui path to the menu shell', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });

    const harness = await RouterTestingHarness.create('/ui');

    expect(harness.routeNativeElement?.querySelector('ef-menu-switch')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('ef-menu')).not.toBeNull();
  });
});
