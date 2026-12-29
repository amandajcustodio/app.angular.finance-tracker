import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { BankService } from '../../../core/services/bank.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { DirtyComponent } from '../../../core/guards/unsaved-changes.guard';
import { AppStore } from '../../../core/repositories/app-store';
import { HolderSelectComponent } from '../../../shared/components/holder-select/holder-select.component';

@Component({
  selector: 'app-bank-form-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PageHeaderComponent,
    HolderSelectComponent,
  ],
  template: `
    <app-page-header title="Novo banco" [breadcrumbs]="[{ label: 'Bancos', path: '/banks' }, { label: 'Novo' }]" />
    <form class="card form-card form-grid" [formGroup]="form" (ngSubmit)="submit()">
      <mat-form-field>
        <mat-label>Nome</mat-label>
        <input matInput formControlName="name" />
      </mat-form-field>
      <mat-form-field>
        <mat-label>Saldo inicial</mat-label>
        <input matInput type="number" step="0.01" formControlName="initial_balance" />
      </mat-form-field>
      <app-holder-select [control]="form.controls.holder_id" label="Titular" />
      <div class="form-actions">
        <a mat-button routerLink="/banks">Cancelar</a>
        <button mat-flat-button type="submit" [disabled]="form.invalid || saving()">
          {{ saving() ? 'Salvando...' : 'Salvar banco' }}
        </button>
      </div>
    </form>
  `,
})
export class BankFormPage implements DirtyComponent {
  private readonly fb = inject(FormBuilder);
  private readonly banks = inject(BankService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly saving = signal(false);
  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    initial_balance: [0, [Validators.min(0)]],
    holder_id: this.fb.control<string | null>(inject(AppStore).defaultHolderId()),
  });

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saving();
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.banks.createBank(this.form.getRawValue()).subscribe({
      next: (bank) => {
        this.form.markAsPristine();
        this.toast.success('Banco criado.');
        void this.router.navigate(['/banks', bank.id]);
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.toast.error(err.message);
      },
    });
  }
}
