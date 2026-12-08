import { Component, effect, ElementRef, inject, input, OnDestroy, viewChild } from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';
import { ThemeService } from '../../../core/services/theme.service';

Chart.register(...registerables);

@Component({
  selector: 'app-chart-block',
  template: `<canvas #canvas aria-label="Gráfico"></canvas>`,
  styles: `canvas { width: 100% !important; max-height: 280px; }`,
})
export class ChartBlockComponent implements OnDestroy {
  readonly config = input.required<ChartConfiguration>();
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly theme = inject(ThemeService);
  private chart?: Chart;

  constructor() {
    effect(() => {
      const config = this.config();
      const canvas = this.canvas()?.nativeElement;
      this.theme.isDark(); // redesenha ao trocar de tema
      if (!canvas) {
        return;
      }
      // Textos e linhas de grade seguem as cores do tema atual.
      const css = getComputedStyle(canvas);
      Chart.defaults.color = css.getPropertyValue('--text-secondary').trim() || '#6b726e';
      Chart.defaults.borderColor = css.getPropertyValue('--border').trim() || '#e6e8e4';
      this.chart?.destroy();
      this.chart = new Chart(canvas, config);
    });
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }
}
