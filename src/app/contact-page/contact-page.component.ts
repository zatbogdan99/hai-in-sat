import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../service/seo.service';
import { CONTACT_LINKS } from '../utils/contact-links';
import { OWNER_FORM_FRAGMENT } from '../properties/properties.component';

/** Iconițele din mockup (desen cu linie, 24 × 24). */
const ICONS = {
  phone: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z',
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
  facebook: 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z',
  instagram: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zM16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37zM17.5 6.5h.01',
  tiktok: 'M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5',
  arrow: 'M5 12h14M12 5l7 7-7 7',
  external: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3',
};

interface ContactRow {
  href: string;
  icon: string;
  title: string;
  sub: string;
  /** Rețelele sociale se deschid în altă filă. */
  external: boolean;
}

/** Pagina Contact, după mockup-ul „redesign Claude”: telefon, e-mail și rețelele sociale, plus cele două formulare. */
@Component({
  selector: 'app-contact-page',
  imports: [RouterLink],
  templateUrl: './contact-page.component.html',
  styleUrl: './contact-page.component.scss',
})
export class ContactPageComponent implements OnInit {
  readonly icons = ICONS;
  /** „Am o proprietate de vânzare” deschide „Vreau și eu!” în pagina Proprietăți. */
  readonly ownerFormFragment = OWNER_FORM_FRAGMENT;

  readonly rows: ContactRow[] = [
    { href: CONTACT_LINKS.phone, icon: ICONS.phone, title: CONTACT_LINKS.phoneText, sub: 'Telefon', external: false },
    { href: CONTACT_LINKS.mailto, icon: ICONS.mail, title: CONTACT_LINKS.emailText, sub: 'E-mail', external: false },
    { href: CONTACT_LINKS.facebook, icon: ICONS.facebook, title: 'Facebook', sub: 'Hai în Sat', external: true },
    { href: CONTACT_LINKS.instagram, icon: ICONS.instagram, title: 'Instagram', sub: '@hai.in.sat', external: true },
    { href: CONTACT_LINKS.tiktok, icon: ICONS.tiktok, title: 'TikTok', sub: '@hai.in.sat', external: true },
  ];

  constructor(private seo: SeoService) {}

  ngOnInit(): void {
    // Fără telefon în descriere: descrierile din SEO nu conțin numere (test:ssr:http).
    this.seo.updatePageMeta({
      title: 'Contact Hai în Sat: telefon, e-mail și rețele sociale',
      description: 'Sună-ne, scrie-ne sau găsește-ne pe Facebook, Instagram și TikTok. Te ajutăm să cumperi sau să vinzi o casă ori un teren în Oltenia de sub Munte, județul Vâlcea.',
      canonicalPath: '/contact'
    });
    this.seo.setBreadcrumbs([
      { name: 'Acasă', path: '/' },
      { name: 'Contact', path: '/contact' }
    ]);
  }
}
