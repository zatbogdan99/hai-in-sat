import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { ContactPageComponent } from './contact-page.component';

describe('ContactPageComponent', () => {
  const render = () => {
    TestBed.configureTestingModule({ imports: [ContactPageComponent], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(ContactPageComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('has one h1 and the texts from the mockup, without the company address', () => {
    const root = render();
    expect(root.querySelectorAll('h1').length).toBe(1);
    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Contactează-ne și hai în sat!');
    expect(root.textContent).not.toContain('CORUXMAN');
    expect(root.textContent).not.toContain('Tudor Vladimirescu');
  });

  it('lists the official phone, the email and the social networks, in the mockup order', () => {
    const links = Array.from(render().querySelectorAll<HTMLAnchorElement>('.cp__list a'));
    expect(links.map(link => link.getAttribute('href'))).toEqual([
      'tel:+40728140628',
      'mailto:contact@xn--hai-n-sat-t5a.ro',
      'https://www.facebook.com/profile.php?id=61560478122728',
      'https://www.instagram.com/hai.in.sat',
      'https://www.tiktok.com/@hai.in.sat',
    ]);
    expect(links[0].querySelector('strong')?.textContent).toBe('0728 140 628');
    expect(links[1].querySelector('strong')?.textContent).toBe('contact@hai-în-sat.ro');
    // Doar rețelele sociale se deschid în altă filă, și spun asta cititoarelor de ecran.
    for (const link of links.slice(0, 2)) {
      expect(link.getAttribute('target')).toBeNull();
    }
    for (const link of links.slice(2)) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener');
      expect(link.textContent).toContain('se deschide într-o filă nouă');
    }
  });

  it('sends visitors to the two forms', () => {
    const actions = Array.from(render().querySelectorAll<HTMLAnchorElement>('.cp__actions a'));
    expect(actions.map(link => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
      ['Caut o proprietate', '/gaseste-mi-locul'],
      ['Am o proprietate de vânzare', '/proprietati#vreau-si-eu'],
    ]);
  });

  it('sets its own title, description without phone numbers and canonical address', () => {
    render();
    expect(TestBed.inject(Title).getTitle()).toBe('Contact Hai în Sat: telefon, e-mail și rețele sociale');
    const description = TestBed.inject(Meta).getTag('name="description"')?.content ?? '';
    expect(description).toContain('Oltenia de sub Munte');
    expect(description).not.toMatch(/\d{3}/);
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://hai-în-sat.ro/contact');
  });
});
