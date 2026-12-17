import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { FinanceStore, NOW } from '../../../core/finance-store.service';
import { Expense, ExpenseInput } from '../../../core/models';
import { CATEGORIES, MOCK_TODAY } from '../../../core/testing/mock-workspace';
import { flushWorkspace } from '../../../core/testing/load-workspace';
import { ExpenseDialog } from './expense-dialog';

@Component({
  imports: [ExpenseDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-expense-dialog [expense]="expense()" [visible]="visible()" [saving]="saving()" [serverError]="serverError()" (saved)="saved.set($event)" (closed)="closed.set(true)" />`
})
class Host {
  readonly visible = signal(false);
  readonly expense = signal<Expense | null>(null);
  readonly saving = signal(false);
  readonly serverError = signal('');
  readonly saved = signal<ExpenseInput | null>(null);
  readonly closed = signal(false);
}

const RENT: Expense = { id: 'exp-rent', name: 'Apartment rent', amount: 1400, date: '2025-05-01', categoryId: 'cat-housing', category: 'Housing', recurring: true, frequency: 'Monthly' };
const COFFEE: ExpenseInput = { name: 'Coffee', amount: 12.5, date: MOCK_TODAY, categoryId: 'cat-transport', recurring: false, frequency: 'One-time' };

describe('ExpenseDialog', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let form: FormGroup;
  let options: () => { label: string; value: string }[];
  let http: HttpTestingController;

  const errors = () => [...fixture.nativeElement.querySelectorAll('.field-error')].map((el: HTMLElement) => el.textContent?.trim());
  const footer = () => [...fixture.nativeElement.querySelectorAll('.p-dialog-footer button')] as HTMLButtonElement[];
  const submit = () => footer().find(button => button.classList.contains('btn-primary'))!.click();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Host],
      providers: [
        provideZonelessChangeDetection(), provideNoopAnimations(), provideHttpClient(), provideHttpClientTesting(), { provide: NOW, useValue: MOCK_TODAY }
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    // The account's categories come from the API.
    TestBed.inject(FinanceStore).ensureLoaded().subscribe();
    flushWorkspace(http);
    await fixture.whenStable();
    const dialog = fixture.debugElement.children[0].componentInstance as unknown as { form: FormGroup; categories: () => { label: string; value: string }[] };
    form = dialog.form;
    options = dialog.categories;
  });

  afterEach(() => http.verify());

  it('opens blank for a new expense, dated today', async () => {
    host.visible.set(true);
    await fixture.whenStable();
    expect(form.getRawValue()).toEqual({ name: '', amount: '', date: new Date(2025, 4, 24), category: null, recurring: false, frequency: 'Monthly' });
    expect(errors()).toEqual([]);
  });

  it('offers the account’s categories as the choices', () => {
    expect(options()).toEqual(CATEGORIES.map(category => ({ label: category.name, value: category.id })));
  });

  it('opens populated when editing', async () => {
    host.expense.set(RENT);
    host.visible.set(true);
    await fixture.whenStable();
    expect(form.getRawValue()).toEqual({ name: 'Apartment rent', amount: '1400.00', date: new Date(2025, 4, 1), category: 'cat-housing', recurring: true, frequency: 'Monthly' });
  });

  it('keeps the typed values when the parent re-renders while it is open', async () => {
    host.expense.set(RENT);
    host.visible.set(true);
    await fixture.whenStable();
    form.setValue({ ...form.getRawValue(), name: 'Parking', amount: '75', category: 'cat-transport' });

    // A dropdown pick (or any parent re-render) rebinds the inputs without closing the dialog.
    host.expense.set({ ...RENT });
    await fixture.whenStable();
    expect(form.getRawValue()).toEqual(jasmine.objectContaining({ name: 'Parking', amount: '75', category: 'cat-transport' }));
  });

  it('reloads the form when it is reopened', async () => {
    host.visible.set(true);
    await fixture.whenStable();
    form.setValue({ ...form.getRawValue(), name: 'Coffee' });
    host.visible.set(false);
    await fixture.whenStable();
    host.visible.set(true);
    await fixture.whenStable();
    expect(form.getRawValue().name).toBe('');
  });

  it('shows field messages only after a save attempt, then hands the values to the page', async () => {
    host.visible.set(true);
    await fixture.whenStable();
    expect(errors()).toEqual([]);
    form.controls['name'].setValue('Coffee');

    submit();
    await fixture.whenStable();
    expect(errors()).toEqual(['Enter an amount greater than zero.', 'Choose a category.']);
    expect(host.saved()).toBeNull();

    form.setValue({ ...form.getRawValue(), amount: '12.5', category: 'cat-transport' });
    submit();
    await fixture.whenStable();
    expect(host.saved()).toEqual(COFFEE);
    // The page closes the dialog once the API has saved the record.
    expect(host.visible()).toBeTrue();
    expect(host.closed()).toBeFalse();
  });

  it('sends a frequency only for a recurring expense', async () => {
    host.visible.set(true);
    await fixture.whenStable();
    form.setValue({ ...form.getRawValue(), name: 'Cleaner', amount: '80', category: 'cat-lifestyle', recurring: true, frequency: 'Weekly' });
    submit();
    await fixture.whenStable();
    expect(host.saved()).toEqual(jasmine.objectContaining({ recurring: true, frequency: 'Weekly' }));

    form.setValue({ ...form.getRawValue(), recurring: false });
    submit();
    await fixture.whenStable();
    expect(host.saved()).toEqual(jasmine.objectContaining({ recurring: false, frequency: 'One-time' }));
  });

  it('waits while the page saves, and shows why a save failed without losing what was typed', async () => {
    host.visible.set(true);
    await fixture.whenStable();
    form.setValue({ ...form.getRawValue(), name: 'Coffee', amount: '12.5', category: 'cat-transport' });

    host.saving.set(true);
    await fixture.whenStable();
    expect(footer().every(button => button.disabled)).toBeTrue();

    host.saving.set(false);
    host.serverError.set('That category isn’t available. Choose another.');
    await fixture.whenStable();
    expect([...fixture.nativeElement.querySelectorAll('.alert-error')].map((el: HTMLElement) => el.textContent?.trim())).toEqual([
      'That category isn’t available. Choose another.'
    ]);
    expect(form.getRawValue()).toEqual(jasmine.objectContaining({ name: 'Coffee', amount: '12.5' }));
    expect(host.visible()).toBeTrue();
  });

  it('lets the page dismiss it once nothing is being saved', async () => {
    host.visible.set(true);
    await fixture.whenStable();
    footer().find(button => button.classList.contains('btn-outline'))!.click();
    await fixture.whenStable();
    expect(host.closed()).toBeTrue();
  });
});
