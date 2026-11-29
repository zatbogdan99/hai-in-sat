import { afterNextRender, Component, computed, effect, inject, output, signal, untracked, ViewEncapsulation } from '@angular/core';
import { Dialog } from 'primeng/dialog';
import { ConsentChoice, ConsentService } from './consent.service';
import { COOKIE_CATEGORIES } from './cookie-list';

type CategoryKey = keyof ConsentChoice;

/**
 * Bannerul de cookies (bara de jos la prima vizită) și fereastra „Setări cookie-uri”.
 * „Accept toate” și „Refuz toate” au același aspect, cum cer ANSPDCP și EDPB; categoriile pornesc oprite.
 * Fereastra e atașată la body, deci stilurile sunt globale, toate cu prefixul `cc-`.
 */
@Component({
  selector: 'app-cookie-banner',
  imports: [Dialog],
  templateUrl: './cookie-banner.component.html',
  styleUrl: './cookie-banner.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class CookieBannerComponent {
  readonly consent = inject(ConsentService);
  /** „Politica de cookies” e fereastra din AppComponent. */
  readonly openPolicy = output<void>();

  /** Categoriile, textele și cookie-urile lor: aceeași listă ca în „Politica de cookies”. */
  readonly categories = COOKIE_CATEGORIES;

  /** Comutatoarele din fereastră; pornesc de la alegerea salvată (sau oprite) de fiecare dată când se deschide. */
  readonly draft = signal<ConsentChoice>({ statistici: false, marketing: false, video: false });
  /** Data și codul ultimei alegeri, cum apar în fereastră. */
  readonly receipt = computed(() => {
    const r = this.consent.receipt();
    if (!r) {
      return null;
    }
    const when = new Date(r.data);
    const date = Number.isNaN(when.getTime()) ? r.data : when.toLocaleString('ro-RO', { dateStyle: 'long', timeStyle: 'short' });
    return { id: r.id, date };
  });
  /** Pe telefon fereastra urcă de jos, pe toată lățimea. */
  readonly onPhone = signal(false);

  constructor() {
    effect(() => {
      if (this.consent.settingsOpen()) {
        this.draft.set(untracked(() => this.consent.choice()));
      }
    });
    afterNextRender(() => {
      const query = window.matchMedia?.('(max-width: 767px)');
      if (query) {
        this.onPhone.set(query.matches);
        query.addEventListener?.('change', (e) => this.onPhone.set(e.matches));
      }
    });
  }

  toggle(key: CategoryKey): void {
    this.draft.update((d) => ({ ...d, [key]: !d[key] }));
  }

  closeSettings(visible: boolean): void {
    if (!visible) {
      this.consent.settingsOpen.set(false);
    }
  }
}
