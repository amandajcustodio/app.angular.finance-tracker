import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { ConfirmService } from '../services/confirm.service';

export interface DirtyComponent {
  hasUnsavedChanges(): boolean;
}

export const unsavedChangesGuard: CanDeactivateFn<DirtyComponent> = async (component) => {
  if (!component.hasUnsavedChanges()) {
    return true;
  }
  const confirm = inject(ConfirmService);
  return confirm.confirm({
    title: 'Descartar alterações?',
    message: 'Há alterações não salvas. Deseja sair mesmo assim?',
    confirmLabel: 'Sair',
    danger: true,
  });
};
