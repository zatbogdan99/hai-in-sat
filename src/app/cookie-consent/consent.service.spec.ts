import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { CONSENT_COOKIE, CONSENT_VERSION, ConsentLogBody, ConsentService, GTM_ID } from './consent.service';

type TestWindow = Window & { dataLayer?: unknown[]; gtag?: unknown; clarity?: { q?: ArrayLike<unknown>[] } };

const ID = '3f2b8c1e-7a4d-4e9b-9c2a-5d6e7f8a9b0c';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function clearCookies(): void {
  for (const name of document.cookie.split('; ').map((c) => c.split('=')[0]).filter(Boolean)) {
    document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
}

function savedCookie(): Record<string, unknown> | null {
  const raw = document.cookie.split('; ').find((c) => c.startsWith(`${CONSENT_COOKIE}=`));
  return raw ? JSON.parse(decodeURIComponent(raw.slice(CONSENT_COOKIE.length + 1))) : null;
}

/** Un cookie salvat la o vizită de dinainte, cu versiunea curentă a textelor. */
function seedCookie(choice: Record<string, unknown>): void {
  const value = { v: CONSENT_VERSION, data: '2026-11-11T10:00:00.000Z', banner: true, id: ID, sursa: 'banner', notat: true, ...choice };
  document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify(value))}; Path=/`;
}

/** Comenzile puse în coada Microsoft Clarity, ca liste. */
function clarityCommands(): unknown[][] {
  return ((window as TestWindow).clarity?.q ?? []).map((e) => Array.from(e));
}

/** Comenzile gtag din dataLayer (obiecte `arguments`), ca liste. */
function gtagCommands(): unknown[][] {
  return ((window as TestWindow).dataLayer ?? [])
    .filter((e) => e && typeof e === 'object' && 'length' in (e as object) && !Array.isArray(e))
    .map((e) => Array.from(e as ArrayLike<unknown>));
}

describe('ConsentService', () => {
  let service: ConsentService;
  let appendScript: jasmine.Spy;
  let reloadPage: jasmine.Spy;
  let sendLog: jasmine.Spy<(body: ConsentLogBody) => Promise<boolean>>;

  function create(platform: 'browser' | 'server' = 'browser', serverConfirms = true): void {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: platform }] });
    service = TestBed.inject(ConsentService);
    // GTM nu se încarcă din teste, pagina nu se reîncarcă și nimic nu pleacă spre server.
    appendScript = spyOn<any>(service, 'appendScript');
    reloadPage = spyOn<any>(service, 'reloadPage');
    sendLog = spyOn<any>(service, 'sendLog').and.returnValue(Promise.resolve(serverConfirms));
  }

  const sentBodies = () => sendLog.calls.allArgs().map(([body]) => body);

  beforeEach(() => {
    clearCookies();
    delete (window as TestWindow).dataLayer;
    delete (window as TestWindow).gtag;
    delete (window as TestWindow).clarity;
  });

  afterEach(() => {
    clearCookies();
    delete (window as TestWindow).dataLayer;
    delete (window as TestWindow).gtag;
    delete (window as TestWindow).clarity;
  });

  it('shows the banner when nothing was chosen and loads nothing before consent', () => {
    create();
    expect(service.bannerVisible()).toBeFalse(); // înainte de init (server, hidratare) nu apare nimic
    service.init();

    expect(service.bannerVisible()).toBeTrue();
    expect(service.video()).toBeFalse();
    expect(service.receipt()).toBeNull();
    expect(appendScript).not.toHaveBeenCalled();
    expect(sendLog).not.toHaveBeenCalled();
    expect(savedCookie()).toBeNull();
  });

  it('saves "Accept toate" and starts GTM with Consent Mode v2 set before it', () => {
    create();
    service.init();
    service.acceptAll();

    expect(savedCookie()).toEqual(jasmine.objectContaining({ v: CONSENT_VERSION, banner: true, statistici: true, marketing: true, video: true }));
    expect(String(savedCookie()!['data'])).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(service.bannerVisible()).toBeFalse();
    expect(appendScript).toHaveBeenCalledOnceWith(`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`);

    const commands = gtagCommands();
    const def = commands.findIndex((c) => c[0] === 'consent' && c[1] === 'default');
    const update = commands.find((c) => c[0] === 'consent' && c[1] === 'update');
    expect(commands[def][2]).toEqual(jasmine.objectContaining({ analytics_storage: 'denied', ad_storage: 'denied' }));
    expect(update?.[2]).toEqual(jasmine.objectContaining({
      analytics_storage: 'granted', ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'denied',
    }));
    const layer = (window as TestWindow).dataLayer!;
    const gtmStart = layer.findIndex((e) => (e as { event?: string }).event === 'gtm.js');
    expect(gtmStart).toBeGreaterThan(layer.findIndex((e) => Array.from(e as ArrayLike<unknown>)[1] === 'default'));
  });

  it('saves "Refuz toate" and loads no tracker', () => {
    create();
    service.init();
    service.refuseAll();

    expect(savedCookie()).toEqual(jasmine.objectContaining({ v: CONSENT_VERSION, banner: true, statistici: false, marketing: false, video: false }));
    expect(service.bannerVisible()).toBeFalse();
    expect(appendScript).not.toHaveBeenCalled();
  });

  it('reads a saved choice after hydration and starts GTM only with the categories accepted', () => {
    seedCookie({ statistici: true, marketing: false, video: false });
    create();
    service.init();

    expect(service.bannerVisible()).toBeFalse();
    expect(service.statistici()).toBeTrue();
    expect(service.video()).toBeFalse();
    expect(service.receipt()).toEqual({ id: ID, data: '2026-11-11T10:00:00.000Z' });
    expect(appendScript).toHaveBeenCalledTimes(1);
    expect(sendLog).not.toHaveBeenCalled(); // serverul o notase deja
    expect(gtagCommands().find((c) => c[1] === 'update')?.[2]).toEqual(jasmine.objectContaining({
      analytics_storage: 'granted', ad_storage: 'denied',
    }));
  });

  it('asks again when the saved choice belongs to an older version of the banner', () => {
    // Versiunea 1 (publicată în noiembrie 2026) nu avea cod și nu spunea ce fac Meta și TikTok cu datele.
    document.cookie = `${CONSENT_COOKIE}=${encodeURIComponent(JSON.stringify({ v: 1, data: '2026-11-06T10:00:00.000Z', banner: true, statistici: true, marketing: true, video: true }))}; Path=/`;
    create();
    service.init();

    expect(service.bannerVisible()).toBeTrue();
    expect(service.statistici()).toBeFalse();
    expect(appendScript).not.toHaveBeenCalled();
    expect(sendLog).not.toHaveBeenCalled();
  });

  it('accepts only the videos from the player box and keeps the banner for the other categories', () => {
    create();
    service.acceptVideo(); // un clic reluat după hidratare, înainte de init

    expect(service.video()).toBeTrue();
    expect(service.statistici()).toBeFalse();
    expect(service.bannerVisible()).toBeTrue();
    expect(savedCookie()).toEqual(jasmine.objectContaining({ banner: false, video: true, sursa: 'video' }));
    expect(appendScript).not.toHaveBeenCalled();
  });

  it('keeps an earlier choice when the videos are accepted later', () => {
    seedCookie({ statistici: true, marketing: false, video: false });
    create();
    service.init();
    service.acceptVideo();

    expect(savedCookie()).toEqual(jasmine.objectContaining({ banner: true, statistici: true, marketing: false, video: true, id: ID }));
    expect(service.bannerVisible()).toBeFalse();
  });

  it('deletes the Google Analytics cookies and reloads without GTM when statistics are withdrawn', () => {
    create();
    service.init();
    service.acceptAll();
    document.cookie = '_ga=GA1.1.123.456; Path=/';
    document.cookie = '_ga_TEST123=GS1.1.789; Path=/';
    document.cookie = '_fbp=fb.1.123; Path=/';

    service.saveChoice({ statistici: false, marketing: true, video: true });

    expect(document.cookie).not.toContain('_ga');
    expect(document.cookie).toContain('_fbp'); // marketing a rămas acceptat
    expect(reloadPage).toHaveBeenCalledTimes(1);
    expect(gtagCommands().filter((c) => c[1] === 'update').pop()?.[2]).toEqual(jasmine.objectContaining({ analytics_storage: 'denied' }));
    expect(service.statistici()).toBeFalse();
    // Retragerea pleacă spre server înainte de reîncărcarea paginii.
    expect(sentBodies().pop()).toEqual(jasmine.objectContaining({ statistici: false, marketing: true, sursa: 'setari' }));
  });

  it('deletes the Google Ads, Meta and TikTok cookies when marketing is withdrawn, keeping statistics', () => {
    create();
    service.init();
    service.acceptAll();
    for (const c of ['_ga=GA1.1.1.2', '_gcl_au=1.1.3', '_fbp=fb.1.4', '_ttp=abc', 'ttcsid_C123=1.2', '_tt_enable_cookie=1']) {
      document.cookie = `${c}; Path=/`;
    }

    service.saveChoice({ statistici: true, marketing: false, video: true });

    const names = document.cookie.split('; ').map((c) => c.split('=')[0]);
    expect(names).toContain('_ga');
    for (const gone of ['_gcl_au', '_fbp', '_ttp', 'ttcsid_C123', '_tt_enable_cookie']) {
      expect(names).not.toContain(gone);
    }
    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it('tells Microsoft Clarity the choice before GTM starts, with advertising always refused', () => {
    create();
    service.init();
    service.acceptAll();

    // Marketing e acceptat, dar Clarity nu primește acord de reclame: ar trimite date către Microsoft Advertising.
    expect(clarityCommands()).toEqual([['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }]]);
    expect(appendScript).toHaveBeenCalledTimes(1);
  });

  it('refuses Microsoft Clarity when only marketing is accepted', () => {
    create();
    service.init();
    service.saveChoice({ statistici: false, marketing: true, video: false });

    expect(clarityCommands()).toEqual([['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }]]);
  });

  it('deletes the Microsoft Clarity cookies when statistics are withdrawn', () => {
    create();
    service.init();
    service.acceptAll();
    document.cookie = '_clck=abc%7C2%7Cxyz; Path=/';
    document.cookie = '_clsk=def%7C123; Path=/';

    service.saveChoice({ statistici: false, marketing: true, video: true });

    const names = document.cookie.split('; ').map((c) => c.split('=')[0]);
    expect(names).not.toContain('_clck');
    expect(names).not.toContain('_clsk');
    expect(clarityCommands().pop()).toEqual(['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }]);
    expect(reloadPage).toHaveBeenCalledTimes(1);
  });

  it('reloads when a category is added while GTM is running, so every tag starts from the saved choice', () => {
    create();
    service.init();
    service.saveChoice({ statistici: true, marketing: false, video: false });
    expect(reloadPage).not.toHaveBeenCalled(); // prima alegere: GTM abia pornește

    service.saveChoice({ statistici: true, marketing: true, video: false });

    expect(reloadPage).toHaveBeenCalledTimes(1);
    expect(savedCookie()).toEqual(jasmine.objectContaining({ statistici: true, marketing: true }));
    // Fără o actualizare din mers: Clarity ar citi din Consent Mode și acordul de marketing.
    expect(gtagCommands().filter((c) => c[1] === 'update').length).toBe(1);
  });

  it('turns the videos off without reloading the page', () => {
    create();
    service.init();
    service.acceptVideo();
    service.saveChoice({ statistici: false, marketing: false, video: false });

    expect(service.video()).toBeFalse();
    expect(reloadPage).not.toHaveBeenCalled();
  });

  it('sends every choice to the consent log, under one random code, and notes when the server confirmed', async () => {
    create();
    service.init();
    service.acceptAll();

    const first = sentBodies()[0];
    expect(first).toEqual(jasmine.objectContaining({ v: CONSENT_VERSION, statistici: true, marketing: true, video: true, sursa: 'banner' }));
    expect(first.id).toMatch(UUID);
    expect(first.data).toBe(String(savedCookie()!['data']));
    // Doar codul, alegerea, versiunea, sursa și momentul: nimic despre vizitator.
    expect(Object.keys(first).sort()).toEqual(['data', 'id', 'marketing', 'statistici', 'sursa', 'v', 'video']);
    expect(savedCookie()!['notat']).toBeFalse();

    await Promise.resolve();
    expect(savedCookie()).toEqual(jasmine.objectContaining({ id: first.id, notat: true }));
    expect(service.receipt()?.id).toBe(first.id);

    // A doua alegere, din fereastra „Setări cookie-uri”: același cod, altă sursă.
    service.openSettings();
    service.refuseAll();
    expect(sentBodies()[1]).toEqual(jasmine.objectContaining({ id: first.id, statistici: false, marketing: false, video: false, sursa: 'setari' }));
    expect(service.settingsOpen()).toBeFalse();
  });

  it('keeps the choice when the server does not answer and sends it again at the next visit', async () => {
    create('browser', false);
    service.init();
    service.refuseAll();
    await Promise.resolve();

    expect(service.bannerVisible()).toBeFalse(); // alegerea rămâne valabilă
    expect(savedCookie()!['notat']).toBeFalse();
    const first = sentBodies()[0];

    // Vizita următoare: alegerea încă nenotată pleacă din nou, neschimbată.
    TestBed.resetTestingModule();
    create();
    service.init();
    expect(sentBodies()).toEqual([first]);
    await Promise.resolve();
    expect(savedCookie()).toEqual(jasmine.objectContaining({ id: first.id, data: first.data, notat: true }));
  });

  it('treats a cookie without a valid code as no choice', () => {
    seedCookie({ id: '<script>', statistici: true, marketing: true, video: true });
    create();
    service.init();

    expect(service.bannerVisible()).toBeTrue();
    expect(appendScript).not.toHaveBeenCalled();
  });

  it('does nothing on the server, so the SSR HTML is the same for every visitor', () => {
    create('server');
    service.init();
    service.acceptAll();

    expect(service.bannerVisible()).toBeFalse();
    expect(service.video()).toBeFalse();
    expect(savedCookie()).toBeNull();
    expect(appendScript).not.toHaveBeenCalled();
    expect(sendLog).not.toHaveBeenCalled();
  });
});
