import { Component, input, signal, computed, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface ChartDataPoint {
  label: string;
  value: number;
  secondaryValue?: number;
  hint?: string;
}

@Component({
  selector: 'app-admin-area-chart',
  imports: [CommonModule],
  templateUrl: './admin-area-chart.component.html',
  styleUrl: './admin-area-chart.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminAreaChartComponent {
  data = input<ChartDataPoint[]>([]);
  color = input<string>('#f59e0b');
  prefix = input<string>('Rs. ');
  suffix = input<string>('');
  unit = input<string>('PKR');

  width = 650;
  height = 240;
  paddingLeft = 65;
  paddingRight = 20;
  paddingTop = 25;
  paddingBottom = 28;

  gradientId = 'area-grad-' + Math.random().toString(36).substring(2, 9);
  hoveredIndex = signal<number | null>(null);

  get colWidth(): number {
    const count = this.data().length;
    if (count <= 1) return this.width;
    return (this.width - this.paddingLeft - this.paddingRight) / count;
  }

  maxValue = computed(() => {
    const list = this.data();
    if (!list.length) return 100;
    const max = Math.max(0, ...list.flatMap(d => [d.value, d.secondaryValue ?? 0]));
    return max > 0 ? Math.ceil(max * 1.15) : 0;
  });

  minValue = computed(() => {
    const values = this.data().flatMap(d => [d.value, d.secondaryValue ?? 0]);
    const min = Math.min(0, ...values);
    return min < 0 ? Math.floor(min * 1.15) : 0;
  });

  gridLines = computed(() => {
    const max = this.maxValue();
    const min = this.minValue();
    const range = max - min;
    const steps = 4;
    const lines: { y: number; value: number }[] = [];
    const chartHeight = this.height - this.paddingTop - this.paddingBottom;

    for (let i = 0; i <= steps; i++) {
      const val = Math.round(min + (range / steps) * i);
      const y = this.height - this.paddingBottom - (chartHeight * (i / steps));
      lines.push({ y, value: val });
    }
    return lines;
  });

  computedPoints = computed(() => {
    const list = this.data();
    if (!list.length) return [];
    const chartWidth = this.width - this.paddingLeft - this.paddingRight;
    const max = this.maxValue();
    const min = this.minValue();

    return list.map((d, i) => {
      const x = list.length === 1 
        ? this.width / 2 
        : this.paddingLeft + (chartWidth / (list.length - 1)) * i;
      const y = this.yForValue(d.value, min, max);

      let secY: number | undefined;
      if (d.secondaryValue !== undefined) {
        secY = this.yForValue(d.secondaryValue, min, max);
      }

      return {
        ...d,
        x,
        y,
        secY
      };
    });
  });

  hoveredPoint = computed(() => {
    const idx = this.hoveredIndex();
    if (idx === null) return null;
    return this.computedPoints()[idx] || null;
  });

  linePath = computed(() => {
    const pts = this.computedPoints();
    if (pts.length < 2) return '';
    return this.generateSmoothPath(pts.map(p => ({ x: p.x, y: p.y })));
  });

  secondaryLinePath = computed(() => {
    const pts = this.computedPoints().filter(p => p.secY !== undefined);
    if (pts.length < 2) return '';
    return this.generateSmoothPath(pts.map(p => ({ x: p.x, y: p.secY! })));
  });

  areaPath = computed(() => {
    const pts = this.computedPoints();
    if (pts.length < 2) return '';
    const line = this.generateSmoothPath(pts.map(p => ({ x: p.x, y: p.y })));
    const first = pts[0];
    const last = pts[pts.length - 1];
    const baseline = this.yForValue(0, this.minValue(), this.maxValue());
    return `${line} L ${last.x} ${baseline} L ${first.x} ${baseline} Z`;
  });

  formatY(val: number): string {
    if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
    if (val >= 1000) return `${Math.round(val / 1000)}k`;
    return String(val);
  }

  formatTooltipValue(val: number): string {
    return Number(val).toLocaleString();
  }

  private yForValue(value: number, min: number, max: number): number {
    const chartHeight = this.height - this.paddingTop - this.paddingBottom;
    const range = max - min;
    const ratio = range > 0 ? (value - min) / range : 0;
    return this.height - this.paddingBottom - chartHeight * ratio;
  }

  private generateSmoothPath(points: { x: number; y: number }[]): string {
    if (!points.length) return '';
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const curr = points[i];
      const next = points[i + 1];
      const cp1x = curr.x + (next.x - curr.x) / 2;
      const cp1y = curr.y;
      const cp2x = curr.x + (next.x - curr.x) / 2;
      const cp2y = next.y;
      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${next.x} ${next.y}`;
    }
    return d;
  }
}
