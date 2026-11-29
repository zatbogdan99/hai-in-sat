import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { MessageService } from 'primeng/api';
import { AppComponent } from './app.component';
import { Component } from '@angular/core';
import { By, Meta, Title } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import { Auth } from '@angular/fire/auth';
import { LoginComponent } from './login/login.component';
import { NotFoundComponent } from './not-found/not-found.component';
import { ConsentService } from './cookie-consent/consent.service';

@Component({ standalone: true, template: '<p>Pagină publică</p>' })
class PublicTestPage {}

describe('AppComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [AppComponent, RouterTestingModule.withRoutes([
      { path: '', component: PublicTestPage },
      { path: 'login', component: LoginComponent },
      { path: 'public', component: PublicTestPage },
      { path: 'proprietati', component: PublicTestPage },
      { path: 'contact', component: PublicTestPage },
      { path: 'denied', component: PublicTestPage, canActivate: [() => false] },
      { path: '**', component: NotFoundComponent }
    ])],
    providers: [MessageService, provideNoopAnimations(), { provide: Auth, useValue: {} }]
  }));

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it(`should have as title 'hai-in-sat'`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.title).toEqual('hai-in-sat');
  });

  it('exposes the logo and desktop menu as real links, and only Contact as a page link in the footer', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('.topbar__left a')?.getAttribute('href')).toBe('/');
    expect(Array.from(root.querySelectorAll('.nav-chips a')).map(link => link.getAttribute('href'))).toEqual([
      '/oltenia-de-sub-munte', '/satul-lunii', '/proprietati', '/gaseste-mi-locul'
    ]);
    expect(root.querySelector('nav.footer-links')).toBeNull();
    expect(Array.from(root.querySelectorAll('footer.site-footer a[href^="/"]')).map(link => link.getAttribute('href')))
      .toEqual(['/contact']);
  });

  it('keeps only the social networks and the legal buttons in the footer, all social links real', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    const footer = root.querySelector('footer.site-footer')!;
    expect(Array.from(footer.children).map(child => child.className)).toEqual(['footer-social', 'footer-legal']);
    expect(root.querySelector('.footer-contact')).toBeNull();
    expect(footer.querySelectorAll('a[href^="tel:"], a[href^="mailto:"]').length).toBe(0);
    const social = Array.from(root.querySelectorAll<HTMLAnchorElement>('.topbar__right a, .footer-social a'));
    expect(social.length).toBe(6);
    for (const link of social) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.getAttribute('aria-label')).toMatch(/Facebook|Instagram|TikTok/);
    }
  });

  it('navigates through the desktop anchor without a page reload', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/public');
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('.nav-chips a[href="/proprietati"]') as HTMLAnchorElement;
    link.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toBe('/proprietati');
    expect(fixture.nativeElement.querySelector('router-outlet + *')?.textContent).toContain('Pagină publică');
  });

  it('leaves modified and middle clicks to the browser instead of navigating the current tab', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const navigateSpy = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const link = fixture.debugElement.query(By.css('.nav-chips a[href="/proprietati"]'));

    for (const event of [
      new MouseEvent('click', { ctrlKey: true, button: 0 }),
      new MouseEvent('click', { metaKey: true, button: 0 }),
      new MouseEvent('click', { shiftKey: true, button: 0 }),
      new MouseEvent('click', { button: 1 })
    ]) {
      link.triggerEventHandler('click', event);
    }

    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('keeps the legal actions as keyboard-usable buttons that open dialogs without changing route', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const navigateSpy = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const buttons = fixture.debugElement.queryAll(By.css('.footer-legal button'));
    const byText = (text: string) => buttons.find(button => button.nativeElement.textContent.trim() === text)!;

    expect(buttons.map(button => button.nativeElement.textContent.trim())).toEqual([
      'Politica de confidențialitate', 'Termenii și condițiile', 'Politica de cookies', 'Setări cookie-uri'
    ]);
    byText('Politica de confidențialitate').nativeElement.click();
    byText('Setări cookie-uri').nativeElement.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.politica).toBeTrue();
    expect(TestBed.inject(ConsentService).settingsOpen()).toBeTrue();
    expect(navigateSpy).not.toHaveBeenCalled();

    // Fereastra e atașată la body: se închide, ca să nu rămână pentru testele următoare.
    TestBed.inject(ConsentService).settingsOpen.set(false);
    fixture.detectChanges();
  });

  it('opens the Contact page from the footer, after the legal buttons and with the same look', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/public');
    fixture.detectChanges();

    const legal = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.footer-legal > *'));
    const contact = legal[legal.length - 1] as HTMLAnchorElement;
    expect(contact.tagName).toBe('A');
    expect(contact.classList).toContain('footer-chip');
    expect(contact.textContent?.trim()).toBe('Contact');
    expect(contact.getAttribute('href')).toBe('/contact');
    // Fereastra Contact nu mai există: datele sunt pe pagină.
    expect(document.querySelector('.contact-info')).toBeNull();

    contact.click();
    await fixture.whenStable();
    expect(router.url).toBe('/contact');
  });

  it('renders real links in the opened mobile menu and closes it after navigation', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/public');
    const menuButton = fixture.nativeElement.querySelector('button.topbar__menu-button') as HTMLButtonElement;
    expect(menuButton.getAttribute('aria-label')).toBe('Meniu');
    expect(menuButton.getAttribute('aria-expanded')).toBe('false');
    menuButton.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(menuButton.getAttribute('aria-expanded')).toBe('true');

    // PrimeNG appends the open popover to document.body, outside the fixture root.
    const links = Array.from(document.querySelectorAll('.mobile-menu-panel .mobile-menu-list a')) as HTMLAnchorElement[];
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      '/oltenia-de-sub-munte', '/satul-lunii', '/proprietati', '/gaseste-mi-locul'
    ]);
    links.find(link => link.getAttribute('href') === '/proprietati')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url).toBe('/proprietati');
    expect(document.querySelector('.mobile-menu-panel .mobile-menu-list')).toBeNull();
  });

  it('keeps Tab and Shift+Tab inside the open mobile menu, in a loop, even where the browser skips links', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.topbar__menu-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const links = Array.from(document.querySelectorAll('#meniu-mobil a')) as HTMLAnchorElement[];
    expect(links.length).toBe(4);

    const press = (shiftKey: boolean) => {
      const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true });
      fixture.componentInstance.trapMenuFocus(event);
      return event.defaultPrevented;
    };
    links[0].focus();
    expect(press(false)).toBeTrue();
    expect(document.activeElement).toBe(links[1]);
    links[3].focus();
    press(false);
    expect(document.activeElement).toBe(links[0]);
    press(true);
    expect(document.activeElement).toBe(links[3]);
  });

  it('resets noindex when navigating from login or 404 to a public page without its own SEO setup', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const meta = TestBed.inject(Meta);

    for (const path of ['/login', '/missing-page']) {
      await router.navigateByUrl(path);
      fixture.detectChanges();
      expect(meta.getTag('name="robots"')?.content).toBe('noindex, nofollow');
      if (path === '/missing-page') {
        expect(TestBed.inject(Title).getTitle()).toContain('Pagina nu a fost găsită');
        expect(fixture.nativeElement.querySelector('a[href="/proprietati"]')).toBeTruthy();
      }

      await router.navigateByUrl('/public');
      fixture.detectChanges();
      expect(meta.getTag('name="robots"')?.content).toBe('index, follow');
    }
  });

  it('keeps the current page noindex if navigation to a public page is cancelled', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/login');
    fixture.detectChanges();

    expect(await router.navigateByUrl('/denied')).toBeFalse();
    fixture.detectChanges();

    expect(router.url).toBe('/login');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
  });

});
