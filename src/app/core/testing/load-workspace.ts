import { HttpTestingController } from '@angular/common/http/testing';
import { environment } from '../../../environments/environment';
import { BUDGETS, CATEGORIES, EXPENSES, GOALS, INCOMES } from './mock-workspace';

export const API = environment.apiBaseUrl;

/** Answers the four record requests that follow the categories, with the mockup's records. */
export function flushRecords(http: HttpTestingController): void {
  http.expectOne(`${API}/expenses`).flush(EXPENSES);
  http.expectOne(`${API}/income`).flush(INCOMES);
  http.expectOne(`${API}/budgets`).flush(BUDGETS);
  http.expectOne(`${API}/goals`).flush(GOALS);
}

/** Answers the requests `FinanceStore.ensureLoaded()` makes, with the mockup's records. */
export function flushWorkspace(http: HttpTestingController): void {
  http.expectOne(`${API}/categories`).flush(CATEGORIES);
  flushRecords(http);
}
