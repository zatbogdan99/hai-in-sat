# Dovezi pentru bannerul de cookies

Legea cere să putem dovedi acordul vizitatorilor și ce li s-a spus când l-au dat (GDPR art. 7 alin. (1)).

- **Alegerile** stau în baza de date, în colecția `consent_log` a API-ului: cod aleator, alegere, versiunea textelor, sursa și momentul. Se păstrează 24 de luni.
- **Textele și aspectul** fiecărei versiuni stau aici: capturi și textele exacte, luate din site-ul construit, înainte de publicare.

Câmpul `v` din evidență spune ce versiune a textelor a văzut vizitatorul.

## Versiuni

| Versiune | Publicată | Ce s-a schimbat |
|---|---|---|
| [1](v1/) | comisă pe 6 noiembrie 2026 (`ced6de3`); publică cel târziu din 11 noiembrie 2026 | Primul banner: Necesare, Statistici, Marketing (Google Ads, Meta, TikTok) și Videoclipuri YouTube. Fără evidență pe server. |
| [2](v2/) | publicată pe 29 noiembrie 2026, la 22:38, ora României (site: versiunea App Engine `20261129t223529`; API-ul cu evidența: `20261129t223202`, de la 22:33) | Statistici include și Microsoft Clarity. Marketing spune că Meta și TikTok pot folosi datele și la alegerea reclamelor. Lista de cookie-uri apare și în fereastra „Setări cookie-uri”. Alegerile se notează pe server. Butonul „Aleg eu” devine „Preferințe”. |

## Cum se adaugă o versiune

1. Schimbă textele (`src/app/cookie-consent/cookie-list.ts`, bannerul, „Politica de cookies”) și mărește `CONSENT_VERSION`.
2. Construiește site-ul și pune capturile și `texte.md` într-un folder nou, `vN/`.
3. Adaugă un rând în tabelul de mai sus, cu data publicării.
