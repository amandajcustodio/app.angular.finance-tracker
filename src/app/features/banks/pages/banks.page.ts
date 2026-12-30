import { LucidePlus } from '@lucide/angular';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { BankService } from '../../../core/services/bank.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { BrlPipe } from '../../../core/utils/pipes';
import { Bank } from '../../../core/models/bank.model';

import { AppStore } from '../../../core/repositories/app-store';
import { HolderChipsComponent } from '../../../shared/components/holder-chips/holder-chips.component';
@Component({
  selector: 'app-banks-page',
  imports: [
    HolderChipsComponent,
    LucidePlus,
    RouterLink,
    FormsModule,
    MatButtonModule,
    MatSlideToggleModule,
    PageHeaderComponent,
    EmptyStateComponent,
    StatusBadgeComponent,
    BrlPipe,
  ],
  templateUrl: './banks.page.html',
})
export class BanksPage {
  private readonly bankService = inject(BankService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly store = inject(AppStore);
  /** Com o filtro em "Todos", mostra de quem é cada registro. */
  readonly showHolder = computed(() => this.store.holders().length > 0 && this.store.holderFilter() === 'all');
  readonly showInactive = signal(false);
  readonly banks = computed(() =>
    this.bankService.banks().filter((bank) => this.showInactive() || bank.active),
  );
  readonly total = computed(() => this.bankService.totalBalance(!this.showInactive() ? false : true));

  async toggle(bank: Bank): Promise<void> {
    if (bank.active) {
      const ok = await this.confirm.confirm({
        title: 'Desativar banco?',
        message: `${bank.name} deixará de aparecer nas listagens padrão.`,
        confirmLabel: 'Desativar',
        danger: true,
      });
      if (!ok) {
        return;
      }
    }
    this.bankService.updateBank(bank.id, { active: !bank.active }).subscribe({
      next: () => this.toast.success('Banco atualizado.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }

  open(bank: Bank): void {
    void this.router.navigate(['/banks', bank.id]);
  }
}
