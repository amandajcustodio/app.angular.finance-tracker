import { Component } from '@angular/core';

@Component({
  selector: 'app-skeleton',
  template: `
    <div class="sk-grid">
      <div class="sk line"></div>
      <div class="sk line w2"></div>
      <div class="sk card"></div>
      <div class="sk card"></div>
    </div>
  `,
  styles: `
    .sk-grid { display: grid; gap: 1rem; }
    .sk { background: linear-gradient(90deg, var(--skeleton), var(--skeleton-shine), var(--skeleton)); background-size: 200% 100%; animation: shine 1.2s infinite; border-radius: 12px; }
    .line { height: 18px; width: 40%; }
    .w2 { width: 24%; }
    .card { height: 120px; }
    @keyframes shine { 0% { background-position: 100%; } 100% { background-position: -100%; } }
  `,
})
export class SkeletonComponent {}
