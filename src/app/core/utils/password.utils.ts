import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Mesma regra da API (src/auth/password.ts): 8+ caracteres, maiúscula, minúscula, número e símbolo. */
export const PASSWORD_RULES: { label: string; test: (v: string) => boolean }[] = [
  { label: 'Pelo menos 8 caracteres', test: (v) => v.length >= 8 },
  { label: 'Uma letra maiúscula', test: (v) => /\p{Lu}/u.test(v) },
  { label: 'Uma letra minúscula', test: (v) => /\p{Ll}/u.test(v) },
  { label: 'Um número', test: (v) => /\p{N}/u.test(v) },
  { label: 'Um símbolo (ex.: ! @ # $ %)', test: (v) => /[^\p{L}\p{N}\s]/u.test(v) },
];

export const PASSWORD_HINT = 'Mínimo de 8 caracteres, com letra maiúscula, minúscula, número e símbolo.';

export function strongPassword(control: AbstractControl): ValidationErrors | null {
  const v = String(control.value ?? '');
  return PASSWORD_RULES.every((rule) => rule.test(v)) ? null : { weak: true };
}
