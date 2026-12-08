import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ChartConfiguration } from 'chart.js';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { InvestmentService } from '../../../core/services/investment.service';
import { ThemeService } from '../../../core/services/theme.service';
import { simulate } from '../../../core/utils/investment.utils';
import { BrlPipe } from '../../../core/utils/pipes';
import { ChartBlockComponent } from '../../../shared/components/chart-block/chart-block.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Simulador de juros compostos com aporte mensal. */
@Component({
  selector: 'app-simulator-page',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, BrlPipe, ChartBlockComponent, PageHeaderComponent],
  template: `
    <app-page-header
      title="Simulador"
      subtitle="Quanto um aporte mensal rende com juros compostos"
      [breadcrumbs]="[{ label: 'Investimentos', path: '/investments' }, { label: 'Simulador' }]"
    />

    <div class="split">
      <section class="card">
        <h2>Parâmetros</h2>
        <form class="form-stack" [formGroup]="form">
          <mat-form-field>
            <mat-label>Valor inicial (R$)</mat-label>
            <input matInput type="number" step="0.01" min="0" inputmode="decimal" formControlName="initial" />
            <mat-hint>Começa com o valor atual da sua carteira.</mat-hint>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Aporte mensal (R$)</mat-label>
            <input matInput type="number" step="0.01" min="0" inputmode="decimal" formControlName="monthly" />
          </mat-form-field>
          <mat-form-field>
            <mat-label>Rentabilidade (% ao ano)</mat-label>
            <input matInput type="number" step="0.1" min="0" inputmode="decimal" formControlName="annualRate" />
            <mat-hint>Ex.: 10,5 para algo perto de 100% do CDI.</mat-hint>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Prazo (anos)</mat-label>
            <input matInput type="number" step="1" min="1" max="60" inputmode="numeric" formControlName="years" />
          </mat-form-field>
        </form>
      </section>

      <section class="card result">
        <h2>Resultado</h2>
        @if (last(); as last) {
          <div class="meta">
            <div>
              <span>Valor final</span>
              <strong class="num big">{{ last.total | brl }}</strong>
            </div>
            <div>
              <span>Total investido</span>
              <strong class="num">{{ last.invested | brl }}</strong>
            </div>
            <div>
              <span>Juros ganhos</span>
              <strong class="num up">{{ last.total - last.invested | brl }}</strong>
            </div>
          </div>
          <app-chart-block [config]="chart()" />
          <p class="note">
            Valores brutos, sem imposto e sem inflação. Simulação com aporte no fim de cada mês e taxa constante.
          </p>
        } @else {
          <p class="note">Preencha os parâmetros com valores válidos.</p>
        }
      </section>
    </div>
  `,
  styles: `
    .result { display: flex; flex-direction: column; gap: var(--space-5); }
    .result h2 { margin: 0; }
    .big { font-size: 1.5rem !important; }
    .up { color: var(--success); }
    .note { margin: 0; font-size: 0.8125rem; color: var(--text-secondary); }
    .split { grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr); }
    @media (max-width: 900px) { .split { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class SimulatorPage {
  private readonly fb = inject(FormBuilder);
  private readonly theme = inject(ThemeService);
  private readonly investments = inject(InvestmentService);

  readonly form = this.fb.nonNullable.group({
    initial: [Math.round(this.investments.summary().current * 100) / 100, [Validators.required, Validators.min(0)]],
    monthly: [500, [Validators.required, Validators.min(0)]],
    annualRate: [10, [Validators.required, Validators.min(0), Validators.max(100)]],
    years: [10, [Validators.required, Validators.min(1), Validators.max(60)]],
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  readonly points = computed(() => {
    this.value();
    if (this.form.invalid) return [];
    const v = this.form.getRawValue();
    return simulate({ initial: v.initial, monthly: v.monthly, annualRate: v.annualRate, years: Math.round(v.years) });
  });
  readonly last = computed(() => {
    const points = this.points();
    return points.length > 1 ? points[points.length - 1] : null;
  });

  readonly chart = computed<ChartConfiguration>(() => {
    this.theme.isDark();
    const points = this.points().slice(1);
    const css = getComputedStyle(document.documentElement);
    const primary = css.getPropertyValue('--primary').trim() || '#3d8b6e';
    const muted = css.getPropertyValue('--border-strong').trim() || '#c9cec9';
    return {
      type: 'bar',
      data: {
        labels: points.map((p) => `${p.year}º ano`),
        datasets: [
          { label: 'Investido', data: points.map((p) => p.invested), backgroundColor: muted, stack: 's', borderRadius: 4 },
          { label: 'Juros', data: points.map((p) => p.total - p.invested), backgroundColor: primary, stack: 's', borderRadius: 4 },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'bottom' },
          tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${brl(Number(ctx.parsed.y))}` } },
        },
        scales: {
          x: { stacked: true, grid: { display: false } },
          y: { stacked: true, ticks: { callback: (v) => Number(v).toLocaleString('pt-BR', { notation: 'compact', maximumSignificantDigits: 3 }) } },
        },
      },
    };
  });
}
