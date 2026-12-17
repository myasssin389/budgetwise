/**
 * Base URL of the BudgetWise API. Express serves the routes at the root
 * (`/expenses`, not `/api/expenses`); change this when the API moves.
 */
export const environment = {
  apiBaseUrl: 'http://localhost:3000'
} as const;
