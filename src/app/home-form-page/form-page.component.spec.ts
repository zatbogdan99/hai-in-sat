import { ApplicationRef } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';

import { FormPageComponent } from './form-page.component';
import { HomeFormService } from '../service/home-form-service/home-form-service.service';
import { DataService } from '../service/data-service';
import { LoggerService } from '../service/logger.service';
import { HomeFormDto } from '../dto/home-form.dto';

describe('FormPageComponent', () => {
  let component: FormPageComponent;
  let fixture: ComponentFixture<FormPageComponent>;
  let response$: Subject<unknown>;
  let sendHomeEmails: jasmine.Spy;
  let dataService: jasmine.SpyObj<DataService>;
  let root: HTMLElement;

  /** Desenează pagina și rulează și `afterNextRender` (focusul după rezumat sau după trimitere). */
  const render = () => {
    fixture.detectChanges();
    TestBed.inject(ApplicationRef).tick();
  };
  const fillValidForm = () => component.formGroup.patchValue({
    name: 'Popescu', surname: 'Ana', phoneNumber: '0700000000', mail: 'ana@example.test',
    details: 'Un teren lângă Horezu.', propertyType: 'land', terms: true
  });
  const sendButton = () => root.querySelector('.fp-btn--block') as HTMLButtonElement;

  beforeEach(() => {
    response$ = new Subject();
    sendHomeEmails = jasmine.createSpy('sendHomeEmails').and.callFake(() => response$);
    dataService = jasmine.createSpyObj<DataService>('DataService', ['openTermsPopup', 'openPrivacyPopup']);
    TestBed.configureTestingModule({
      imports: [FormPageComponent],
      providers: [
        provideRouter([]),
        { provide: HomeFormService, useValue: { sendHomeEmails } },
        { provide: DataService, useValue: dataService },
        { provide: LoggerService, useValue: jasmine.createSpyObj('LoggerService', ['error']) }
      ]
    });
    fixture = TestBed.createComponent(FormPageComponent);
    component = fixture.componentInstance;
    root = fixture.nativeElement;
    render();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('has one heading, a single form and the steps from the mockup, without the phone line', () => {
    const headings = root.querySelectorAll('h1');
    expect(headings.length).toBe(1);
    expect(headings[0].textContent?.trim()).toBe('Spune-ne ce cauți, iar noi găsim pentru tine');
    expect(root.querySelectorAll('#name').length).toBe(1);
    expect(root.querySelector('#name-mobile')).toBeNull();

    const steps = Array.from(root.querySelectorAll('.fp__steps h2')).map(step => step.textContent?.trim());
    expect(steps).toEqual(['Completezi formularul', 'Te contactăm noi']);
    expect(root.textContent).not.toContain('Te contactăm cu variante');
    expect(root.textContent).not.toContain('Preferi să vorbim direct');
    expect(root.textContent).not.toContain('0728');
    expect(root.querySelector('a[href^="tel:"]')).toBeNull();
  });

  it('keeps every label visible above its field', () => {
    const labels: Record<string, string> = {
      name: 'Nume', surname: 'Prenume', phoneNumber: 'Telefon', mail: 'E-mail', details: 'Detalii'
    };
    for (const [id, text] of Object.entries(labels)) {
      const label = root.querySelector(`label[for="${id}"]`);
      expect(label?.textContent).withContext(id).toContain(text);
      expect(label?.textContent).withContext(id).toContain('(obligatoriu)');
    }
    expect(root.querySelector('fieldset legend')?.textContent).toContain('Ce cauți?');
    expect(root.querySelector('p-float-label, p-toast, p-progressSpinner')).toBeNull();
  });

  it('explains invalid fields under each field and links the message to the field', () => {
    component.formGroup.patchValue({ mail: 'abc', phoneNumber: 'telefon' });
    component.formGroup.markAllAsTouched();
    render();

    const errors = Array.from(root.querySelectorAll('.fp-err')).map(error => error.textContent?.trim());
    expect(errors).toContain('Numele este obligatoriu.');
    expect(errors).toContain('Adresa de e-mail nu este validă.');
    expect(errors).toContain('Numărul de telefon trebuie să conțină doar cifre.');
    expect(errors).toContain('Spune-ne pe scurt ce cauți.');
    expect(errors).toContain('Bifează acordul ca să-ți putem trimite variante.');

    const mail = root.querySelector('#mail') as HTMLInputElement;
    expect(mail.getAttribute('aria-invalid')).toBe('true');
    expect(mail.getAttribute('aria-describedby')).toBe('mail-err');
    expect(root.querySelector('#phoneNumber')!.getAttribute('aria-describedby')).toBe('phoneNumber-hint phoneNumber-err');
    expect(root.querySelector('#name')!.closest('.fp-field')!.classList).toContain('is-invalid');
  });

  it('shows no error before the field is touched', () => {
    expect(root.querySelectorAll('.fp-err').length).toBe(0);
    expect(root.querySelector('#name')!.getAttribute('aria-invalid')).toBeNull();
    expect(root.querySelector('#phoneNumber')!.getAttribute('aria-describedby')).toBe('phoneNumber-hint');
  });

  it('accepts a phone number made only of digits, with at least 10 of them', () => {
    const phone = component.formGroup.get('phoneNumber')!;
    phone.setValue('0728 140');
    expect(phone.valid).toBeFalse();
    phone.setValue('072814062');
    expect(phone.hasError('minlength')).toBeTrue();
    phone.setValue('0728140628');
    expect(phone.valid).toBeTrue();
  });

  it('opens the policies from links in the consent text, without ticking the box', () => {
    const checkbox = root.querySelector('#terms') as HTMLInputElement;
    expect(checkbox.type).toBe('checkbox');
    expect(checkbox.getAttribute('aria-describedby')).toBeNull();
    expect(root.querySelector('#terms-hint')).toBeNull();
    expect(root.textContent).not.toContain('Citește');
    // Numele căsuței e toată propoziția, cu spațiile la locul lor.
    expect(checkbox.getAttribute('aria-labelledby')).toBe('terms-text');
    const text = root.querySelector('#terms-text') as HTMLElement;
    expect(text.textContent?.replace(/\s+/g, ' ').trim())
      .toBe('Sunt de acord cu termenii și condițiile și cu politica de confidențialitate (obligatoriu)');
    // Textul simplu e în etichete, iar linkurile stau între ele, nu în ele.
    const labels = Array.from(text.querySelectorAll('label')) as HTMLLabelElement[];
    expect(labels.map(label => [label.htmlFor, label.textContent?.trim()])).toEqual([
      ['terms', 'Sunt de acord cu'], ['terms', 'și cu'], ['terms', '(obligatoriu)']
    ]);
    expect(text.querySelector('label a, button')).toBeNull();
    const links = text.querySelectorAll('a[href]') as NodeListOf<HTMLAnchorElement>;
    expect(Array.from(links).map(link => link.textContent?.trim())).toEqual(['termenii și condițiile', 'politica de confidențialitate']);
    const page = location.href;
    links[0].click();
    links[1].click();
    expect(dataService.openTermsPopup).toHaveBeenCalledTimes(1);
    expect(dataService.openPrivacyPopup).toHaveBeenCalledTimes(1);
    expect(location.href).withContext('linkurile nu schimbă adresa').toBe(page);
    expect(checkbox.checked).withContext('linkurile nu bifează acordul').toBeFalse();
    expect(component.formGroup.get('terms')!.value).toBeFalse();
    // Oricare bucată de text simplu bifează și debifează acordul.
    labels[0].click();
    expect(component.formGroup.get('terms')!.value).toBeTrue();
    labels[2].click();
    expect(component.formGroup.get('terms')!.value).toBeFalse();
    expect(root.querySelector('a[href^="javascript:"]')).toBeNull();
  });

  it('chooses house or land with real radio buttons in one group', () => {
    const house = root.querySelector('#optHouse') as HTMLInputElement;
    const land = root.querySelector('#optLand') as HTMLInputElement;
    expect(house.checked).toBeTrue();
    expect(house.name).toBe(land.name);

    land.click();
    render();

    expect(component.formGroup.get('propertyType')!.value).toBe('land');
    expect(land.checked).toBeTrue();
    expect(house.checked).toBeFalse();
  });

  it('does not autofocus anything on load', () => {
    expect(root.querySelectorAll('[autofocus]').length).toBe(0);
  });

  it('lists the fields to fix when „Hai în sat” is pressed with errors, without sending', () => {
    expect(sendButton().textContent?.trim()).toBe('Hai în sat');
    sendButton().click();
    render();

    expect(sendHomeEmails).not.toHaveBeenCalled();
    const summary = root.querySelector('.fp-summary') as HTMLElement;
    expect(summary.querySelector('h2')!.textContent).toBe('Mai sunt 6 câmpuri de corectat');
    expect(Array.from(summary.querySelectorAll('li')).map(item => item.textContent?.trim())).toEqual([
      'Numele este obligatoriu.', 'Prenumele este obligatoriu.', 'Telefonul este obligatoriu.',
      'Adresa de e-mail este obligatorie.', 'Spune-ne pe scurt ce cauți.', 'Bifează acordul ca să-ți putem trimite variante.'
    ]);
    expect(document.activeElement).toBe(summary);

    (summary.querySelectorAll('button')[2] as HTMLButtonElement).click();
    expect(document.activeElement).toBe(root.querySelector('#phoneNumber'));

    // Rezumatul se micșorează pe măsură ce câmpurile se corectează.
    component.formGroup.patchValue({ name: 'Popescu', surname: 'Ana', phoneNumber: '0700000000', mail: 'ana@example.test', details: 'Teren' });
    render();
    expect(root.querySelector('.fp-summary h2')!.textContent).toBe('Mai e un câmp de corectat');
  });

  it('sends the request, shows what was sent and lets you start again', () => {
    fillValidForm();
    render();
    sendButton().click();
    render();

    const sent = sendHomeEmails.calls.mostRecent().args[0] as HomeFormDto;
    expect(sent).toEqual(jasmine.objectContaining({
      name: 'Popescu', surname: 'Ana', phone: '0700000000', mail: 'ana@example.test',
      details: 'Un teren lângă Horezu.', propertyType: 'land'
    }));
    expect(sendButton().disabled).toBeTrue();
    expect(sendButton().textContent?.trim()).toBe('Se trimite…');

    sendButton().click();
    expect(sendHomeEmails).toHaveBeenCalledTimes(1);

    response$.next({});
    response$.complete();
    render();

    const done = root.querySelector('.fp-done') as HTMLElement;
    expect(done.textContent).toContain('Mulțumim! Am primit cererea ta.');
    expect(done.textContent).toContain('Popescu Ana');
    expect(done.textContent).toContain('Teren');
    expect(root.querySelector('#name')).toBeNull();
    expect(document.activeElement).toBe(done);
    expect(done.querySelector('a')!.getAttribute('href')).toBe('/proprietati');

    (Array.from(done.querySelectorAll('button')).find(button => button.textContent?.includes('Trimite altă cerere')) as HTMLButtonElement).click();
    render();

    const name = root.querySelector('#name') as HTMLInputElement;
    expect(name.value).toBe('');
    expect(component.formGroup.get('propertyType')!.value).toBe('house');
    expect(component.formGroup.get('terms')!.value).toBeFalse();
    expect(root.querySelector('.fp-summary')).toBeNull();
    expect(document.activeElement).toBe(name);
  });

  it('keeps what was typed and says so when sending fails', () => {
    fillValidForm();
    render();
    sendButton().click();
    response$.error(new Error('503'));
    render();

    expect(root.querySelector('.fp-failed[role="alert"]')!.textContent).toContain('Cererea nu a putut fi trimisă.');
    expect((root.querySelector('#name') as HTMLInputElement).value).toBe('Popescu');
    expect(sendButton().disabled).toBeFalse();
    expect(sendButton().textContent?.trim()).toBe('Hai în sat');
  });
});
