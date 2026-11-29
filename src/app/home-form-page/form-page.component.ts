import { afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs/operators';
import { HomeFormService } from '../service/home-form-service/home-form-service.service';
import { HomeFormDto } from '../dto/home-form.dto';
import { FormStatesUtil } from '../utils/form-states-util';
import { PropertyType } from '../dto/property-type.enum';
import { DataService } from '../service/data-service';
import { SeoService } from '../service/seo.service';
import { LoggerService } from '../service/logger.service';

/** Câmpurile, în ordinea din pagină (și din rezumatul erorilor), cu mesajele de până acum, în ordinea verificării. */
const FIELDS: { control: string; id: string; messages: Record<string, string> }[] = [
  { control: 'name', id: 'name', messages: { required: 'Numele este obligatoriu.' } },
  { control: 'surname', id: 'surname', messages: { required: 'Prenumele este obligatoriu.' } },
  {
    control: 'phoneNumber', id: 'phoneNumber', messages: {
      required: 'Telefonul este obligatoriu.',
      pattern: 'Numărul de telefon trebuie să conțină doar cifre.',
      minlength: 'Numărul de telefon trebuie să aibă minimum 10 cifre.'
    }
  },
  { control: 'mail', id: 'mail', messages: { required: 'Adresa de e-mail este obligatorie.', email: 'Adresa de e-mail nu este validă.' } },
  { control: 'propertyType', id: 'optHouse', messages: { required: 'Alege dacă vrei casă sau teren.' } },
  { control: 'details', id: 'details', messages: { required: 'Spune-ne pe scurt ce cauți.' } },
  // `requiredTrue` raportează tot `required`.
  { control: 'terms', id: 'terms', messages: { required: 'Bifează acordul ca să-ți putem trimite variante.' } }
];

/**
 * Găsește-mi locul: așezarea și formularul din mockup-ul „redesign Claude”, în culorile și fontul site-ului.
 * Un singur formular pentru toate ecranele, etichete deasupra câmpurilor, erorile sub câmp, un rezumat al erorilor
 * când apeși „Hai în sat” cu câmpuri greșite, iar după trimitere vezi ce ai trimis.
 */
@Component({
  selector: 'app-form-page',
  templateUrl: './form-page.component.html',
  styleUrls: ['./form-page.component.scss'],
  imports: [ReactiveFormsModule, RouterLink]
})
export class FormPageComponent implements OnInit {
  formGroup!: FormGroup;
  PropertyType = PropertyType;
  /** Devine adevărat la prima apăsare pe „Hai în sat” cu câmpuri greșite; de atunci se vede rezumatul. */
  triedToSend = false;
  sending = false;
  sendFailed = false;
  /** Ce s-a trimis; când există, cardul arată confirmarea în locul formularului. */
  sent: HomeFormDto | null = null;

  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private host: ElementRef<HTMLElement> = inject(ElementRef);

  constructor(private homeFormService: HomeFormService,
              private formBuilder: FormBuilder,
              private dataService: DataService,
              private seo: SeoService,
              private logger: LoggerService) {
  }

  ngOnInit(): void {
    this.seo.updatePageMeta({
      title: 'Găsește-ți casa sau terenul ideal în Oltenia de sub Munte',
      description: 'Completează formularul și echipa noastră te ajută să găsești casa tradițională sau terenul perfect în sate din Oltenia de sub Munte, județul Vâlcea.',
      canonicalPath: '/gaseste-mi-locul'
    });
    this.seo.setBreadcrumbs([
      { name: 'Acasă', path: '/' },
      { name: 'Găsește-mi locul', path: '/gaseste-mi-locul' }
    ]);

    this.formGroup = this.formBuilder.group({
      name: ['', Validators.required],
      surname: ['', Validators.required],
      // Aceleași reguli ca la „Vreau și eu!”: doar cifre, minimum 10.
      phoneNumber: ['', [Validators.required, Validators.pattern(/^\d+$/), Validators.minLength(10)]],
      mail: ['', [Validators.required, Validators.email]],
      details: new FormControl('', { validators: [Validators.required] }),
      propertyType: new FormControl<PropertyType | null>(PropertyType.HOUSE, { validators: [Validators.required] }),
      terms: new FormControl<boolean>(false, { validators: [Validators.requiredTrue] }),
      newsletter: new FormControl<boolean>(false)
    });
  }

  /** Mesajul de sub câmp apare după ce omul a atins câmpul sau a apăsat „Hai în sat”. */
  errorFor(control: string): string | null {
    const c = this.formGroup.get(control);
    if (!c || c.valid || !(c.touched || c.dirty)) {
      return null;
    }
    const messages = FIELDS.find(field => field.control === control)?.messages ?? {};
    const code = Object.keys(messages).find(key => c.hasError(key));
    return code ? messages[code] : null;
  }

  /** Indicația și, când există, eroarea câmpului, citite de cititoarele de ecran împreună cu eticheta. */
  describedBy(control: string, hintId?: string): string | null {
    const ids = [hintId, this.errorFor(control) ? `${control}-err` : undefined].filter(Boolean);
    return ids.length ? ids.join(' ') : null;
  }

  /** Câmpurile încă greșite, în ordinea din pagină; gol până la prima încercare de trimitere. */
  get summary(): { id: string; message: string }[] {
    if (!this.triedToSend) {
      return [];
    }
    return FIELDS
      .map(field => ({ id: field.id, message: this.errorFor(field.control) }))
      .filter((item): item is { id: string; message: string } => !!item.message);
  }

  focusField(id: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus();
  }

  sendRequest(): void {
    if (this.sending) {
      return;
    }
    this.sendFailed = false;
    if (this.formGroup.invalid) {
      this.triedToSend = true;
      this.formGroup.markAllAsTouched();
      FormStatesUtil.markAllAsDirty(this.formGroup);
      this.focusAfterRender('.fp-summary');
      return;
    }

    const value = this.formGroup.getRawValue();
    const formData = new HomeFormDto();
    formData.name = value.name;
    formData.surname = value.surname;
    formData.phone = value.phoneNumber;
    formData.mail = value.mail;
    formData.details = value.details || '';
    formData.propertyType = value.propertyType ?? PropertyType.HOUSE;
    this.sending = true;
    this.homeFormService.sendHomeEmails(formData)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.sending = false)
      )
      .subscribe({
        next: () => {
          this.sent = formData;
          this.triedToSend = false;
          this.focusAfterRender('.fp-done');
        },
        error: (error) => {
          // Ce a completat omul rămâne în formular, ca să poată încerca din nou.
          this.logger.error('There was an error!', error);
          this.sendFailed = true;
        }
      });
  }

  /** „Trimite altă cerere”: formularul gol, cu focusul pe primul câmp. */
  newRequest(): void {
    this.sent = null;
    this.triedToSend = false;
    this.sendFailed = false;
    this.formGroup.reset({
      name: '',
      surname: '',
      phoneNumber: '',
      mail: '',
      details: '',
      propertyType: PropertyType.HOUSE,
      terms: false,
      newsletter: false
    });
    this.focusAfterRender('#name');
  }

  openTermenii(event?: Event) {
    // deschide pop-up-ul global din footer; linkul din acord nu duce nicăieri
    event?.preventDefault();
    this.dataService.openTermsPopup();
  }

  openPolitica(event?: Event) {
    // deschide pop-up-ul global din footer; linkul din acord nu duce nicăieri
    event?.preventDefault();
    this.dataService.openPrivacyPopup();
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }
}
