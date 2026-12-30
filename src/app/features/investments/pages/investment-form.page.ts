import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { DirtyComponent } from '../../../core/guards/unsaved-changes.guard';
import {
  InvestmentIndexer,
  InvestmentLiquidity,
  InvestmentRisk,
  InvestmentType,
} from '../../../core/models/investment.model';
import { InvestmentDetails, InvestmentService } from '../../../core/services/investment.service';
import { ToastService } from '../../../core/services/toast.service';
import { fromJsDate, parseDateOnly, toDateOnlyString } from '../../../core/utils/date.utils';
import {
  INVESTMENT_INDEXER_LABELS,
  INVESTMENT_LIQUIDITY_LABELS,
  INVESTMENT_RISK_LABELS,
  INVESTMENT_TYPE_EXAMPLES,
  INVESTMENT_TYPE_LABELS,
} from '../../../core/utils/labels';
import { BankSelectComponent } from '../../../shared/components/bank-select/bank-select.component';
import { HolderSelectComponent } from '../../../shared/components/holder-select/holder-select.component';
import { AppStore } from '../../../core/repositories/app-store';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

const toJsDate = (value: string) => {
  const d = parseDateOnly(value);
  return new Date(d.year, d.month - 1, d.day);
};
const toIso = (value: Date | null) => (value ? toDateOnlyString(fromJsDate(value)) : null);

/** Tipos com cotação em bolsa/exchange (ticker, quantidade e cotação automática). */
const QUOTED: InvestmentType[] = ['stocks', 'reits', 'crypto'];
/** Tipos em que indexador e taxa fazem sentido. */
const RATED: InvestmentType[] = ['fixed_income', 'treasury', 'savings', 'pension', 'other'];
/** Tipos que podem ser isentos de IR (LCI, LCA, CRI, CRA…). */
const EXEMPTABLE: InvestmentType[] = ['fixed_income', 'funds', 'other'];

@Component({
  selector: 'app-investment-form-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    BankSelectComponent,
    HolderSelectComponent,
    PageHeaderComponent,
  ],
  templateUrl: './investment-form.page.html',
  styles: `
    .check { margin-left: calc(-1 * var(--space-2)); align-self: center; }
    .hint { margin: 0; font-size: 0.8125rem; color: var(--text-secondary); }
  `,
})
export class InvestmentFormPage implements DirtyComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(InvestmentService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(AppStore);

  readonly id = this.route.snapshot.paramMap.get('id');
  readonly saving = signal(false);
  readonly types = Object.entries(INVESTMENT_TYPE_LABELS) as [InvestmentType, string][];
  readonly indexers = Object.entries(INVESTMENT_INDEXER_LABELS) as [InvestmentIndexer, string][];
  readonly liquidities = Object.entries(INVESTMENT_LIQUIDITY_LABELS) as [InvestmentLiquidity, string][];
  readonly risks = Object.entries(INVESTMENT_RISK_LABELS) as [InvestmentRisk, string][];
  readonly examples = INVESTMENT_TYPE_EXAMPLES;
  readonly labels = INVESTMENT_TYPE_LABELS;
  readonly goals = this.service.goals;

  readonly form = this.fb.group({
    name: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(2), Validators.maxLength(140)]),
    type: this.fb.nonNullable.control<InvestmentType>('fixed_income', Validators.required),
    bank_id: this.fb.control<string | null>(null),
    institution_name: this.fb.nonNullable.control('', Validators.maxLength(80)),
    goal_id: this.fb.control<string | null>(null),
    holder_id: this.fb.control<string | null>(this.store.defaultHolderId()),
    // Só no cadastro: custo e posição mudam depois por aportes e resgates.
    invested_amount: this.fb.control<number | null>(null, [Validators.min(0.01)]),
    current_value: this.fb.control<number | null>(null, [Validators.min(0)]),
    quantity: this.fb.control<number | null>(null, [Validators.min(0)]),
    debit: this.fb.nonNullable.control(false),
    debit_bank_id: this.fb.control<string | null>(null),
    start_date: this.fb.control<Date | null>(new Date(), Validators.required),
    maturity_date: this.fb.control<Date | null>(null),
    indexer: this.fb.control<InvestmentIndexer | null>(null),
    rate: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(10000)]),
    liquidity: this.fb.control<InvestmentLiquidity | null>(null),
    liquidity_days: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(3650)]),
    risk: this.fb.control<InvestmentRisk | null>(null),
    tax_exempt: this.fb.nonNullable.control(false),
    ticker: this.fb.nonNullable.control('', [Validators.maxLength(20), Validators.pattern(/^[A-Za-z0-9.-]*$/)]),
    auto_quote: this.fb.nonNullable.control(false),
    notes: this.fb.nonNullable.control(''),
  });

  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });
  readonly type = computed(() => this.value().type ?? 'fixed_income');
  readonly isQuoted = computed(() => QUOTED.includes(this.type()));
  readonly isRated = computed(() => RATED.includes(this.type()));
  readonly canBeExempt = computed(() => EXEMPTABLE.includes(this.type()));
  readonly hasBank = computed(() => !!this.value().bank_id);
  readonly debit = computed(() => !!this.value().debit);
  readonly indexer = computed(() => this.value().indexer ?? null);
  readonly liquidity = computed(() => this.value().liquidity ?? null);
  readonly ratePlaceholder = computed(() => {
    switch (this.indexer()) {
      case 'cdi':
        return 'Ex.: 110 (= 110% do CDI)';
      case 'selic':
        return 'Ex.: 100 (= 100% da Selic)';
      case 'ipca':
        return 'Ex.: 6 (= IPCA + 6%)';
      case 'prefixed':
        return 'Ex.: 12 (= 12% ao ano)';
      default:
        return '';
    }
  });

  constructor() {
    if (this.id) {
      const item = this.store.rawState().investments.find((i) => i.id === this.id);
      if (item) {
        this.form.patchValue({
          ...item,
          institution_name: item.institution_name ?? '',
          ticker: item.ticker ?? '',
          start_date: toJsDate(item.start_date),
          maturity_date: item.maturity_date ? toJsDate(item.maturity_date) : null,
          notes: item.notes ?? '',
        });
      }
    } else {
      this.form.controls.invested_amount.addValidators(Validators.required);
    }
    // Ao escolher um banco como instituição, sugere descontar o aporte dele.
    this.form.controls.bank_id.valueChanges.subscribe((bankId) => {
      if (!this.id && bankId && !this.form.controls.debit_bank_id.value) {
        this.form.controls.debit_bank_id.setValue(bankId);
      }
      // A pessoa acompanha a do banco, se ainda não foi escolhida à mão.
      const bank = bankId ? this.store.rawState().banks.find((b) => b.id === bankId) : null;
      if (bank && !this.form.controls.holder_id.dirty) {
        this.form.controls.holder_id.setValue(bank.holder_id ?? null);
      }
    });
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !this.saving();
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const start = toIso(v.start_date)!;
    const maturity = toIso(v.maturity_date);
    if (maturity && maturity < start) {
      this.toast.error('O vencimento deve ser depois da data da aplicação.');
      return;
    }
    const quoted = this.isQuoted();
    const ticker = quoted ? v.ticker.trim().toUpperCase() || null : null;
    if (quoted && v.auto_quote && !ticker) {
      this.toast.error('Informe o ticker para usar a cotação automática.');
      return;
    }
    if (!this.id && v.debit && !v.debit_bank_id) {
      this.toast.error('Escolha o banco de onde sai o dinheiro.');
      return;
    }
    const details: InvestmentDetails = {
      name: v.name,
      type: v.type,
      bank_id: v.bank_id,
      institution_name: v.bank_id ? null : v.institution_name.trim() || null,
      goal_id: v.goal_id,
      holder_id: v.holder_id,
      start_date: start,
      maturity_date: maturity,
      indexer: this.isRated() ? v.indexer : null,
      rate: this.isRated() && v.indexer ? v.rate : null,
      liquidity: v.liquidity,
      liquidity_days: v.liquidity === 'd_plus' ? v.liquidity_days : null,
      risk: v.risk,
      // FIIs (rendimentos) e poupança são isentos por regra.
      tax_exempt: this.canBeExempt() ? v.tax_exempt : v.type === 'reits' || v.type === 'savings',
      ticker,
      auto_quote: quoted && v.auto_quote,
      notes: v.notes.trim() || null,
    };
    this.saving.set(true);
    const request = this.id
      ? this.service.update(this.id, details)
      : this.service.create({
          ...details,
          invested_amount: v.invested_amount!,
          current_value: v.current_value,
          quantity: quoted ? v.quantity || null : null,
          debit_bank_id: v.debit ? v.debit_bank_id : null,
        });
    request.subscribe({
      next: (changes) => {
        this.form.markAsPristine();
        this.toast.success(this.id ? 'Investimento atualizado.' : 'Investimento cadastrado.');
        const id = this.id ?? changes.investments?.[0]?.id;
        void this.router.navigate(id ? ['/investments', id] : ['/investments']);
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.toast.error(err.message);
      },
    });
  }
}
