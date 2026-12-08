import { inject, Injectable } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly snackBar = inject(MatSnackBar);

  private config(panelClass: string, duration: number): MatSnackBarConfig {
    const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 960px)').matches;
    return {
      duration,
      panelClass: [panelClass],
      horizontalPosition: mobile ? 'center' : 'right',
      verticalPosition: mobile ? 'bottom' : 'top',
    };
  }

  success(message: string): void {
    this.snackBar.open(message, 'OK', this.config('toast-success', 3200));
  }

  error(message?: string): void {
    this.snackBar.open(message || 'Não foi possível concluir a operação.', 'OK', this.config('toast-error', 4500));
  }
}
