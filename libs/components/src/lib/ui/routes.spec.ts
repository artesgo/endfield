import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes as publicRoutes } from '../../index';
import { Essence } from '../essence/essence';
import { routes } from './routes';
import { Ui } from './ui';

describe('ui routes', () => {
  it('exports the routes from the public API', () => {
    expect(publicRoutes).toBe(routes);
  });

  it('redirects the empty path to the essence view', () => {
    const redirect = routes.find((route) => route.path === '');

    expect(redirect).toMatchObject({
      redirectTo: 'essence',
      pathMatch: 'full',
    });
  });

  it('maps the ui and essence paths to their components', () => {
    expect(routes.find((route) => route.path === 'ui')?.component).toBe(Ui);
    expect(routes.find((route) => route.path === 'essence')?.component).toBe(Essence);
  });

  it('resolves the empty path to the essence component', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });

    const harness = await RouterTestingHarness.create('/');

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Essence Farm Solver');
  });

  it('resolves the ui path to the menu shell', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });

    const harness = await RouterTestingHarness.create('/ui');

    expect(harness.routeNativeElement?.querySelector('ef-menu-switch')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('ef-menu')).not.toBeNull();
  });
});
