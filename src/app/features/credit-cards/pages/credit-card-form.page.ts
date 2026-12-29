import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { CreditCardService } from '../../../core/services/credit-card.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { BankSelectComponent } from '../../../shared/components/bank-select/bank-select.component';
import { DirtyComponent } from '../../../core/guards/unsaved-changes.guard';
import { AppStore } from '../../../core/repositories/app-store';
import { HolderSelectComponent } from '../../../shared/components/holder-select/holder-select.component';

@Component({
  selector: 'app-credit-card-form-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    PageHeaderComponent,
    BankSelectComponent,
    HolderSelectComponent,
  ],
  templateUrl: './credit-card-form.page.html',
})
export class CreditCardFormPage implements DirtyComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(CreditCardService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(AppStore);
  readonly saving = signal(false);
  readonly id = this.route.snapshot.paramMap.get('id');
  readonly form = this.fb.nonNullable.group({
    nickname: ['', [Validators.required, Validators.minLength(2)]],
    number: this.fb.control<number | null>(null),
    limit: this.fb.control<number | null>(null),
    bank_id: this.fb.control<string | null>(null),
    closing_day: this.fb.control<number | null>(null, [Validators.min(1), Validators.max(31)]),
    due_day: this.fb.control<number | null>(null, [Validators.min(1), Validators.max(31)]),
    holder_id: this.fb.control<string | null>(this.store.defaultHolderId()),
  });

  constructor() {
    if (this.id) {
      const card = this.store.rawState().credit_cards.find((item) => item.id === this.id);
      if (card) {
        this.form.patchValue(card);
      }
    }
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saving();
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      return;
    }
    this.saving.set(true);
    const payload = this.form.getRawValue();
    const request = this.id
      ? this.service.updateCard(this.id, payload)
      : this.service.createCard(payload);
    request.subscribe({
      next: () => {
        this.form.markAsPristine();
        this.toast.success(this.id ? 'Cartão atualizado.' : 'Cartão criado.');
        void this.router.navigate(['/credit-cards']);
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.toast.error(err.message);
      },
    });
  }
}
