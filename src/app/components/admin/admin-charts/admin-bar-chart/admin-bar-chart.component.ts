import { Component, input, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface BarChartItem {
  label: string;
  value: number;
  sublabel?: string;
  color?: string;
}

@Component({
  selector: 'app-admin-bar-chart',
  imports: [CommonModule],
  templateUrl: './admin-bar-chart.component.html',
  styleUrl: './admin-bar-chart.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminBarChartComponent {
  data = input<BarChartItem[]>([]);
  defaultColor = input<string>('#f59e0b');
  prefix = input<string>('');
  suffix = input<string>('');

  width = 650;
  height = 240;
  paddingLeft = 55;
  paddingRight = 20;
  paddingTop = 25;
  paddingBottom = 28;

  hoveredIndex = signal<number | null>(null);

  maxValue = computed(() => {
    const list = this.data();
    if (!list.length) return 100;
    const max = Math.max(...list.map(d => d.value));
    return max <= 0 ? 100 : Math.ceil(max * 1.15);
  });

  gridLines = computed(() => {
    const max = this.maxValue();
    const steps = 4;
    const lines: { y: number; value: number }[] = [];
    const chartHeight = this.height - this.paddingTop - this.paddingBottom;

    for (let i = 0; i <= steps; i++) {
      const val = Math.round((max / steps) * i);
      const y = this.height - this.paddingBottom - (chartHeight * (i / steps));
      lines.push({ y, value: val });
    }
    return lines;
  });

  computedBars = computed(() => {
    const list = this.data();
    if (!list.length) return [];
    const totalAvailWidth = this.width - this.paddingLeft - this.paddingRight;
    const chartHeight = this.height - this.paddingTop - this.paddingBottom;
    const max = this.maxValue();

    const slotWidth = totalAvailWidth / list.length;
    const barWidth = Math.max(16, Math.min(42, slotWidth * 0.58));

    return list.map((item, idx) => {
      const x = this.paddingLeft + (slotWidth * idx) + (slotWidth - barWidth) / 2;
      const ratio = max > 0 ? item.value / max : 0;
      const barH = Math.max(4, chartHeight * ratio);
      const y = this.height - this.paddingBottom - barH;

      return {
        ...item,
        x,
        y,
        width: barWidth,
        height: barH
      };
    });
  });

  hoveredBar = computed(() => {
    const idx = this.hoveredIndex();
    if (idx === null) return null;
    return this.computedBars()[idx] || null;
  });

  formatY(val: number): string {
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `${Math.round(val / 1000)}k`;
    return String(val);
  }

  formatTooltipValue(val: number): string {
    return Number(val).toLocaleString();
  }
}
