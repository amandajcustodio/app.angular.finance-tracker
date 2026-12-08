import { Component, effect, ElementRef, input, OnDestroy, viewChild } from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-chart-block',
  template: `<canvas #canvas aria-label="Gráfico"></canvas>`,
  styles: `canvas { width: 100% !important; max-height: 280px; }`,
})
export class ChartBlockComponent implements OnDestroy {
  readonly config = input.required<ChartConfiguration>();
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private chart?: Chart;

  constructor() {
    effect(() => {
      const config = this.config();
      const canvas = this.canvas()?.nativeElement;
      if (!canvas) {
        return;
      }
      this.chart?.destroy();
      this.chart = new Chart(canvas, config);
    });
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }
}
