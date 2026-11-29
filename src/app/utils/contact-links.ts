/** Datele de contact ale site-ului, folosite în antet, subsol, politici și pagina Contact. */
export const CONTACT_LINKS = {
  /** Telefonul oficial: așa în linkuri, schema și llms.txt; pe ecran se scrie `phoneText`. */
  phone: 'tel:+40728140628',
  phoneText: '0728 140 628',
  // Forma ASCII a domeniului: unele programe de email nu acceptă diacritice în adresă.
  mailto: 'mailto:contact@xn--hai-n-sat-t5a.ro',
  emailText: 'contact@hai-în-sat.ro',
  facebook: 'https://www.facebook.com/profile.php?id=61560478122728',
  instagram: 'https://www.instagram.com/hai.in.sat',
  tiktok: 'https://www.tiktok.com/@hai.in.sat',
} as const;
