/**
 * Lista de cookie-uri și tehnologii asemănătoare, pe categorii. E singura listă din site: o folosesc și fereastra
 * „Setări cookie-uri” („Vezi cookie-urile”), și „Politica de cookies”, deci cele două nu pot ajunge să difere.
 *
 * Trebuie să rămână la zi cu etichetele din GTM. La o unealtă nouă sau un scop nou se schimbă aici, crește
 * CONSENT_VERSION (consent.service.ts) și se completează CSP-ul din server.ts.
 */
export type CookieCategoryKey = 'necesare' | 'statistici' | 'marketing' | 'video';

export interface CookieInfo {
  /** Numele, cum apare în browser. */
  name: string;
  /** Cine îl pune. */
  who: string;
  /** Cât rămâne în browser. */
  duration: string;
  /** La ce folosește. */
  what: string;
}

export interface CookieCategory {
  key: CookieCategoryKey;
  name: string;
  /** Companiile din spatele categoriei, afișate sub nume; gol la cele necesare. */
  who: string;
  /** Explicația din fereastra „Setări cookie-uri”. */
  text: string;
  cookies: CookieInfo[];
}

export const COOKIE_CATEGORIES: ReadonlyArray<CookieCategory> = [
  {
    key: 'necesare',
    name: 'Necesare',
    who: '',
    text: 'Țin minte alegerea ta din banner și autentificarea în pagina de administrare. Nu trimit date altor companii.',
    cookies: [
      {
        name: 'hai_consimtamant',
        who: 'Hai în sat',
        duration: '12 luni',
        what: 'Ține minte alegerea ta din banner și codul ei din evidența acordurilor.',
      },
      {
        name: 'firebaseLocalStorageDb (memoria browserului)',
        who: 'Google Firebase, pentru noi',
        duration: 'până la deconectare',
        what: 'Păstrează autentificarea administratorilor site-ului, doar după ce se autentifică.',
      },
    ],
  },
  {
    key: 'statistici',
    name: 'Statistici',
    who: 'Google Analytics, Microsoft Clarity',
    text: 'Ne arată câți oameni vizitează site-ul și ce pagini citesc, ca să-l facem mai bun. Microsoft Clarity înregistrează și cum folosești paginile: unde dai clic și cât derulezi. Datele ajung la Google și Microsoft, inclusiv în SUA.',
    cookies: [
      {
        name: '_ga',
        who: 'Google Analytics',
        duration: '2 ani',
        what: 'Deosebește vizitatorii între ei, fără să ne spună cine sunt.',
      },
      {
        name: '_ga_…',
        who: 'Google Analytics',
        duration: '2 ani',
        what: 'Ține minte vizita în curs.',
      },
      {
        name: '_clck',
        who: 'Microsoft Clarity',
        duration: '12 luni',
        what: 'Deosebește vizitatorii între ei, fără să ne spună cine sunt.',
      },
      {
        name: '_clsk',
        who: 'Microsoft Clarity',
        duration: 'o zi',
        what: 'Leagă paginile văzute în aceeași vizită.',
      },
      {
        name: 'CLID, MUID, ANONCHK, MR, SM',
        who: 'Microsoft, pe adresele clarity.ms și bing.com',
        duration: 'cel mult 13 luni',
        what: 'Recunosc browserul pe site-urile care folosesc Clarity și pe cele ale Microsoft.',
      },
    ],
  },
  {
    key: 'marketing',
    name: 'Marketing',
    who: 'Google Ads, Meta (Facebook, Instagram), TikTok',
    text: 'Ne arată dacă reclamele noastre aduc oameni pe site. Meta și TikTok pot folosi aceste date și ca să aleagă reclamele pe care ți le arată. Datele ajung la Google, Meta și TikTok, inclusiv în afara UE.',
    cookies: [
      {
        name: '_gcl_au',
        who: 'Google Ads',
        duration: '90 de zile',
        what: 'Arată dacă o vizită vine dintr-o reclamă de-a noastră.',
      },
      {
        name: '_fbp',
        who: 'Meta (Facebook, Instagram)',
        duration: '90 de zile',
        what: 'Arată dacă reclamele noastre aduc vizite. Meta îl poate folosi și la alegerea reclamelor pe care ți le arată.',
      },
      {
        name: '_fbc',
        who: 'Meta (Facebook, Instagram)',
        duration: '90 de zile',
        what: 'Apare doar când vii pe site dintr-o reclamă Meta.',
      },
      {
        name: '_ttp, ttcsid, ttcsid_…',
        who: 'TikTok',
        duration: '13 luni de la ultima folosire',
        what: 'Arată dacă reclamele noastre de pe TikTok aduc vizite. TikTok le poate folosi și la alegerea reclamelor pe care ți le arată.',
      },
      {
        name: '_tt_enable_cookie, ttclid',
        who: 'TikTok',
        duration: '13 luni de la ultima folosire',
        what: 'Pot apărea când vii pe site dintr-o reclamă TikTok.',
      },
    ],
  },
  {
    key: 'video',
    name: 'Videoclipuri YouTube',
    who: 'YouTube (Google)',
    text: 'Încarcă videoclipurile direct în pagină. YouTube salvează date în browserul tău și află ce videoclipuri vezi.',
    cookies: [
      {
        name: 'yt-player-…, ytidb::…, YtIdbMeta (memoria browserului)',
        who: 'YouTube (Google)',
        duration: 'stabilită de YouTube',
        what: 'Date tehnice și despre vizionare, salvate după ce accepți videoclipurile. Folosim modul YouTube de confidențialitate avansată.',
      },
    ],
  },
];
