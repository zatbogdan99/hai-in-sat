import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { environment } from '../../environments/environment';

/** Categoriile din banner. Cele necesare nu apar aici: sunt mereu active. */
export interface ConsentChoice {
  statistici: boolean;
  marketing: boolean;
  video: boolean;
}

/** De unde vine o alegere: bara de la prima vizită, fereastra „Setări cookie-uri” sau caseta unui videoclip. */
export type ConsentSource = 'banner' | 'setari' | 'video';

/** Ce rămâne în cookie: alegerea, versiunea textului, data și codul din evidența acordurilor. */
export interface StoredConsent extends ConsentChoice {
  v: number;
  data: string;
  /** false când vizitatorul a acceptat doar videoclipurile, din caseta playerului; bannerul rămâne atunci afișat. */
  banner: boolean;
  /** Cod aleator al browserului, sub care alegerile sunt notate pe server. Nu spune cine e vizitatorul. */
  id: string;
  sursa: ConsentSource;
  /** true după ce serverul a confirmat că a notat alegerea; până atunci trimiterea se reia la următoarea pagină. */
  notat: boolean;
}

/** Ce primește serverul pentru evidența acordurilor (`POST /consent-log`). Fără date despre vizitator. */
export interface ConsentLogBody extends ConsentChoice {
  id: string;
  v: number;
  sursa: ConsentSource;
  data: string;
}

export const CONSENT_COOKIE = 'hai_consimtamant';
/** Se mărește când se schimbă categoriile sau ce se folosește în ele: toți vizitatorii sunt întrebați din nou. */
export const CONSENT_VERSION = 2;
/** Alegerea se păstrează 12 luni; după aceea bannerul apare din nou. */
export const CONSENT_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
export const GTM_ID = 'GTM-N3527C3S';

const NONE: ConsentChoice = { statistici: false, marketing: false, video: false };
const ALL: ConsentChoice = { statistici: true, marketing: true, video: true };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SOURCES: ReadonlyArray<ConsentSource> = ['banner', 'setari', 'video'];

/** Cookie-urile puse de etichetele din GTM, șterse când vizitatorul își retrage acordul pentru categoria lor. */
const TRACKER_COOKIES: Record<'statistici' | 'marketing', RegExp> = {
  // Google Analytics și Microsoft Clarity (_clck, _clsk).
  statistici: /^(_ga|_gid|_gat|_clck$|_clsk$)/,
  // Google Ads, Meta Pixel și TikTok Pixel (_ttp, ttcsid, ttcsid_<pixel>, _tt_enable_cookie, ttclid).
  marketing: /^(_gcl_|_fbp$|_fbc$|_ttp$|_tt_enable_cookie$|ttcsid|ttclid$)/,
};

type ClarityQueue = ((...args: unknown[]) => void) & { q?: unknown[] };
type ConsentWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; clarity?: ClarityQueue };

/**
 * Consimțământul pentru cookie-uri (Legea 506/2004, art. 4 alin. 5).
 *
 * Până la acord nu se încarcă nimic opțional: Google Tag Manager pornește abia după „Statistici” sau „Marketing”,
 * iar videoclipurile YouTube abia după „Videoclipuri YouTube”. Pe server și în timpul hidratării alegerea e
 * necunoscută (undefined), deci HTML-ul nu depinde de cookie: bannerul lipsește și videoclipurile au caseta cu
 * mesajul. După hidratare, AppComponent cheamă init(), care citește cookie-ul.
 *
 * Fiecare alegere e trimisă și serverului nostru (`POST /consent-log`): cod aleator, alegere, versiune, moment.
 * Așa acordul și momentul lui pot fi dovedite (GDPR art. 7 alin. (1)). Trimiterea nu ține în loc alegerea:
 * dacă nu reușește, se reia la următoarea pagină.
 */
@Injectable({ providedIn: 'root' })
export class ConsentService {
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** undefined = încă necitit (server, hidratare); null = vizitatorul n-a ales nimic. */
  private readonly stored = signal<StoredConsent | null | undefined>(undefined);
  private gtmLoaded = false;

  /** Fereastra „Setări cookie-uri” (din „Preferințe” sau din subsol). */
  readonly settingsOpen = signal(false);

  readonly bannerVisible = computed(() => {
    const s = this.stored();
    return s === null || (s !== undefined && !s.banner);
  });
  readonly statistici = computed(() => this.stored()?.statistici === true);
  readonly marketing = computed(() => this.stored()?.marketing === true);
  readonly video = computed(() => this.stored()?.video === true);
  /** Alegerea curentă, cu tot oprit dacă nu există una; de aici pornesc comutatoarele din fereastră. */
  readonly choice = computed<ConsentChoice>(() => {
    const s = this.stored();
    return s ? { statistici: s.statistici, marketing: s.marketing, video: s.video } : { ...NONE };
  });
  /** Momentul și codul ultimei alegeri, afișate în „Setări cookie-uri”; null dacă vizitatorul n-a ales nimic. */
  readonly receipt = computed(() => {
    const s = this.stored();
    return s ? { id: s.id, data: s.data } : null;
  });

  /** Citește alegerea salvată; doar în browser, o singură dată, după hidratare. */
  init(): void {
    if (!this.isBrowser || this.stored() !== undefined) {
      return;
    }
    const saved = this.read();
    this.stored.set(saved);
    if (saved) {
      this.applyTrackers(saved);
      if (!saved.notat) {
        this.log(saved);
      }
    }
  }

  /** „Accept toate” și „Refuz toate” există și în bară, și în fereastră: sursa e cea deschisă în acel moment. */
  acceptAll(): void {
    this.save(ALL, true, this.settingsOpen() ? 'setari' : 'banner');
  }

  refuseAll(): void {
    this.save(NONE, true, this.settingsOpen() ? 'setari' : 'banner');
  }

  saveChoice(choice: ConsentChoice): void {
    this.save(choice, true, 'setari');
  }

  /** Butonul din caseta videoclipului: acord doar pentru YouTube; celelalte categorii rămân cum erau. */
  acceptVideo(): void {
    // Un clic dinaintea hidratării e reluat poate înaintea lui init(): alegerea veche se citește întâi, ca să nu se piardă.
    this.init();
    const s = this.stored();
    this.save({ statistici: s?.statistici ?? false, marketing: s?.marketing ?? false, video: true }, s?.banner ?? false, 'video');
  }

  openSettings(): void {
    this.init();
    this.settingsOpen.set(true);
  }

  private save(choice: ConsentChoice, fromBanner: boolean, sursa: ConsentSource): void {
    if (!this.isBrowser) {
      return;
    }
    this.init();
    const before = this.stored();
    const next: StoredConsent = {
      v: CONSENT_VERSION,
      data: new Date().toISOString(),
      banner: fromBanner,
      // Același cod la fiecare schimbare din același browser: alegerile unui vizitator se leagă între ele.
      id: before?.id ?? this.newId(),
      sursa,
      notat: false,
      ...choice,
    };
    this.write(next);
    this.stored.set(next);
    this.settingsOpen.set(false);
    // Cererea e pornită cu `keepalive`, deci ajunge la server și dacă pagina se reîncarcă imediat (la retragere).
    this.log(next);

    const changed = (['statistici', 'marketing'] as const).filter((k) => (before?.[k] ?? false) !== next[k]);
    const withdrawn = changed.filter((k) => !next[k]);
    if (withdrawn.length) {
      this.gtag('consent', 'update', this.consentMode(next));
      this.clarityConsent(next);
      this.deleteCookies(withdrawn.map((k) => TRACKER_COOKIES[k]));
    }
    if (changed.length && this.gtmLoaded) {
      // Etichetele deja pornite nu se pot opri din pagină, iar Clarity ar prelua din Consent Mode și acordul de
      // marketing. Pagina se reîncarcă, iar etichetele pornesc de la alegerea salvată (sau nu mai pornesc deloc).
      this.reloadPage();
      return;
    }
    this.applyTrackers(next);
  }

  /** GTM pornește doar cu acord pentru statistici sau marketing, cu Consent Mode v2 setat înaintea lui. */
  private applyTrackers(s: ConsentChoice): void {
    if (!s.statistici && !s.marketing) {
      return;
    }
    const w = this.window();
    if (!w) {
      return;
    }
    if (!this.gtmLoaded) {
      w.dataLayer = w.dataLayer || [];
      // gtag pune `arguments` în dataLayer: GTM citește comenzile de consimțământ doar în forma asta, nu ca listă.
      w.gtag = w.gtag || function gtag() { w.dataLayer!.push(arguments); };
      this.gtag('consent', 'default', {
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
        analytics_storage: 'denied',
        functionality_storage: 'denied',
        personalization_storage: 'denied',
        security_storage: 'granted',
      });
      this.gtag('set', 'ads_data_redaction', true);
      this.gtag('consent', 'update', this.consentMode(s));
      this.clarityConsent(s);
      w.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      this.appendScript(`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`);
      this.gtmLoaded = true;
    } else {
      this.gtag('consent', 'update', this.consentMode(s));
    }
    // Pentru declanșatorii din GTM care vor să știe alegerea (de exemplu Meta Pixel, care nu citește Consent Mode).
    w.dataLayer!.push({ event: 'hai_consimtamant', statistici: s.statistici, marketing: s.marketing });
  }

  private consentMode(s: ConsentChoice): Record<string, 'granted' | 'denied'> {
    const marketing = s.marketing ? 'granted' : 'denied';
    return {
      analytics_storage: s.statistici ? 'granted' : 'denied',
      ad_storage: marketing,
      ad_user_data: marketing,
      // Remarketing (reclame pentru cei care au vizitat site-ul) nu e în textul categoriei Marketing. Dacă se adaugă,
      // textul din banner și politica de cookies trebuie să-l spună, CONSENT_VERSION crește, iar aici devine `marketing`.
      ad_personalization: 'denied',
    };
  }

  private gtag(...args: unknown[]): void {
    this.window()?.gtag?.(...args);
  }

  /**
   * Microsoft Clarity (pornit din GTM) primește alegerea prin propria coadă de comenzi, pusă aici înaintea lui GTM:
   * statisticile după alegere, reclamele mereu refuzate. Fără comanda asta, Clarity ar citi din Consent Mode și
   * `ad_storage`, adică acordul dat pentru Google, Meta și TikTok, și ar trimite date către Microsoft Advertising.
   */
  private clarityConsent(s: ConsentChoice): void {
    const w = this.window();
    if (!w) {
      return;
    }
    if (!w.clarity) {
      // Aceeași coadă ca în fragmentul oficial Clarity: comenzile sunt reluate când se încarcă scriptul lui.
      const queue: ClarityQueue = function clarity() { (queue.q = queue.q || []).push(arguments); };
      w.clarity = queue;
    }
    w.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: s.statistici ? 'granted' : 'denied' });
  }

  private read(): StoredConsent | null {
    const prefix = `${CONSENT_COOKIE}=`;
    const raw = this.document.cookie.split('; ').find((c) => c.startsWith(prefix))?.slice(prefix.length);
    if (!raw) {
      return null;
    }
    try {
      const p = JSON.parse(decodeURIComponent(raw));
      if (p?.v !== CONSENT_VERSION) {
        return null;
      }
      if (typeof p.id !== 'string' || !UUID.test(p.id)) {
        return null;
      }
      return {
        v: CONSENT_VERSION,
        data: String(p.data ?? ''),
        banner: p.banner !== false,
        id: p.id,
        sursa: SOURCES.includes(p.sursa) ? p.sursa : 'banner',
        notat: p.notat === true,
        statistici: p.statistici === true,
        marketing: p.marketing === true,
        video: p.video === true,
      };
    } catch {
      return null;
    }
  }

  private write(s: StoredConsent): void {
    const secure = this.document.location?.protocol === 'https:' ? '; Secure' : '';
    this.document.cookie =
      `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(s))}; Max-Age=${CONSENT_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;
  }

  /** Google Analytics pune cookie-urile pe domeniul principal; se șterg și cu domeniu, și fără. */
  private deleteCookies(patterns: RegExp[]): void {
    const host = this.document.location?.hostname ?? '';
    const names = this.document.cookie.split('; ').map((c) => c.split('=')[0]).filter((n) => patterns.some((p) => p.test(n)));
    for (const name of names) {
      for (const domain of ['', `; Domain=${host}`, `; Domain=.${host}`]) {
        this.document.cookie = `${name}=; Max-Age=0; Path=/${domain}`;
      }
    }
  }

  /** Trimite alegerea în evidența de pe server și notează în cookie când serverul a confirmat. */
  private log(s: StoredConsent): void {
    const body: ConsentLogBody = {
      id: s.id, v: s.v, statistici: s.statistici, marketing: s.marketing, video: s.video, sursa: s.sursa, data: s.data,
    };
    void this.sendLog(body).then((ok) => {
      const current = this.stored();
      // Între timp vizitatorul poate să fi ales altceva: confirmarea e doar pentru alegerea trimisă.
      if (ok && current && current.id === s.id && current.data === s.data && !current.notat) {
        const confirmed = { ...current, notat: true };
        this.write(confirmed);
        this.stored.set(confirmed);
      }
    });
  }

  private newId(): string {
    const crypto = this.window()?.crypto;
    if (crypto?.randomUUID) {
      return crypto.randomUUID();
    }
    // Browsere mai vechi sau pagini fără HTTPS: același format (UUID v4), din numere aleatoare.
    const bytes = new Uint8Array(16);
    if (crypto?.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      bytes.forEach((_, i) => (bytes[i] = Math.floor(Math.random() * 256)));
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  private window(): ConsentWindow | null {
    return this.document.defaultView as ConsentWindow | null;
  }

  /** Separată, ca testele să nu trimită nimic. Răspunde true doar dacă serverul a notat alegerea. */
  protected sendLog(body: ConsentLogBody): Promise<boolean> {
    const w = this.window();
    if (!w?.fetch) {
      return Promise.resolve(false);
    }
    return w
      .fetch(`${environment.apiBaseUrl}/consent-log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        keepalive: true,
        credentials: 'omit',
      })
      .then((response) => response.ok, () => false);
  }

  /** Separate, ca testele să nu încarce GTM și să nu reîncarce pagina. */
  protected appendScript(src: string): void {
    const script = this.document.createElement('script');
    script.async = true;
    script.src = src;
    this.document.head.appendChild(script);
  }

  protected reloadPage(): void {
    this.document.defaultView?.location.reload();
  }
}
