import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-page-header',
  imports: [RouterLink],
  template: `
    <header class="page-header">
      <div>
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
      align-items: flex-start;
      gap: 1.25rem;
      margin-bottom: 1.75rem;
      flex-wrap: wrap;
    }
    h1 {
      margin: 0;
      font-size: 1.75rem;
      font-weight: 650;
      letter-spacing: -0.03em;
    }
    p {
      margin: 0.35rem 0 0;
      color: var(--text-secondary);
    }
    .crumbs {
      display: flex;
      gap: 0.4rem;
      font-size: 0.8rem;
      color: var(--text-secondary);
      margin-bottom: 0.45rem;
    }
    .crumbs a { color: var(--text-secondary); }
    .actions { display: flex; gap: 0.75rem; align-items: center; }
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly breadcrumbs = input<{ label: string; path?: string }[]>([]);
  readonly action = output<void>();
}
