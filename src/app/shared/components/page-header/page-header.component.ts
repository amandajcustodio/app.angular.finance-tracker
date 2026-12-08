import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-page-header',
  imports: [RouterLink],
  template: `
    <header class="page-header">
      <div class="heading">
        @if (breadcrumbs().length) {
          <nav class="crumbs" aria-label="Breadcrumb">
            @for (item of breadcrumbs(); track item.label; let last = $last) {
              @if (item.path && !last) {
                <a [routerLink]="item.path">{{ item.label }}</a>
                <span aria-hidden="true">/</span>
              } @else {
                <span>{{ item.label }}</span>
              }
            }
          </nav>
        }
        <h1>{{ title() }}</h1>
        @if (subtitle()) {
          <p>{{ subtitle() }}</p>
        }
      </div>
      <div class="actions">
        <ng-content />
      </div>
    </header>
  `,
  styles: `
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: var(--space-4) var(--space-6);
      flex-wrap: wrap;
      padding-bottom: var(--space-1);
    }
    .heading { min-width: 0; }
    h1 {
      margin: 0;
      font-size: 1.625rem;
      font-weight: 650;
      letter-spacing: -0.025em;
    }
    p {
      margin: var(--space-1) 0 0;
      color: var(--text-secondary);
      font-size: 0.9375rem;
    }
    .crumbs {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
      font-size: 0.8125rem;
      color: var(--text-secondary);
      margin-bottom: var(--space-2);
    }
    .crumbs a { color: var(--text-secondary); }
    .crumbs a:hover { color: var(--primary); text-decoration: underline; }
    .actions {
      display: flex;
      gap: var(--space-3);
      align-items: center;
      flex-wrap: wrap;
    }
    .actions:empty { display: none; }
    @media (max-width: 600px) {
      h1 { font-size: 1.375rem; }
      .actions { width: 100%; }
      .actions > ::ng-deep * { flex: 1 1 140px; }
    }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly breadcrumbs = input<{ label: string; path?: string }[]>([]);
  readonly action = output<void>();
}
