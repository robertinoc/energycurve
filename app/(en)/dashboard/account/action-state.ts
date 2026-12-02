/**
 * What the account forms' server actions answer with, and where they start.
 *
 * Lives outside `actions.ts` on purpose. That file is `"use server"`, and such
 * a file may export only async functions: Next builds an action reference for
 * every export, and a plain object export makes the module throw at runtime —
 * «A "use server" file can only export async functions, found object» — which
 * in a production build turned every action on /dashboard/account into a 500,
 * saving the name included. Types are erased, but the constant is a value, so
 * both live here and the forms import them from here.
 */

export interface AccountActionState {
  ok: boolean
  message: string | null
}

export const IDLE_ACCOUNT_STATE: AccountActionState = { ok: false, message: null }
