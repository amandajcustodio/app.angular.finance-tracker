import { LucidePlus } from '@lucide/angular';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { CreditCardService } from '../../../core/services/credit-card.service';
import { BankService } from '../../../core/services/bank.service';
import { ConfirmService } from '../../../core/services/confirm.service';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { StatusBadgeComponent } from '../../../shared/components/status-badge/status-badge.component';
import { BrlPipe } from '../../../core/utils/pipes';
import { maskedCardNumber } from '../../../core/utils/labels';
import { CreditCard } from '../../../core/models/credit-card.model';

import { AppStore } from '../../../core/repositories/app-store';
import { HolderChipsComponent } from '../../../shared/components/holder-chips/holder-chips.component';
@Component({
  selector: 'app-credit-cards-page',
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
  templateUrl: './credit-cards.page.html',
})
export class CreditCardsPage {
  private readonly cardsService = inject(CreditCardService);
  private readonly banks = inject(BankService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  readonly store = inject(AppStore);
  /** Com o filtro em "Todos", mostra de quem é cada registro. */
  readonly showHolder = computed(() => this.store.holders().length > 0 && this.store.holderFilter() === 'all');
  readonly showInactive = signal(false);
  readonly cards = computed(() =>
    this.cardsService.cards().filter((card) => this.showInactive() || card.active),
  );
  readonly mask = maskedCardNumber;

  bankName(id: string | null): string {
    return this.banks.banks().find((item) => item.id === id)?.name ?? '—';
  }

  async toggle(card: CreditCard): Promise<void> {
    if (card.active) {
      const ok = await this.confirm.confirm({
        title: 'Desativar cartão?',
        message: `${card.nickname} será ocultado das listagens padrão.`,
        confirmLabel: 'Desativar',
        danger: true,
      });
      if (!ok) {
        return;
      }
    }
    this.cardsService.updateCard(card.id, { active: !card.active }).subscribe({
      next: () => this.toast.success('Cartão atualizado.'),
      error: (err: Error) => this.toast.error(err.message),
    });
  }
}
