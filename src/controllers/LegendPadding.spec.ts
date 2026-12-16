import { registry } from 'chart.js';
import type { ChartConfiguration } from 'chart.js';
import { beforeAll, expect, test, vi } from 'vitest';
import createChart from '../__tests__/createChart';
import { GeoFeature } from '../elements';
import { ColorLogarithmicScale, ColorScale, ProjectionScale } from '../scales';
import type { IColorScaleOptions, IProjectionScaleOptions } from '../scales';
import { baseDefaults } from '../scales/LegendScale';
import { ChoroplethController } from './ChoroplethController';

const feature = {
  type: 'Feature' as const,
  properties: {},
  geometry: {
    type: 'LineString' as const,
    coordinates: [
      [-10, 0],
      [0, 10],
    ],
  },
};
const padding = { left: 50, top: 35, right: 30, bottom: 20 };

beforeAll(() => {
  registry.addControllers(ChoroplethController);
  registry.addScales(ProjectionScale, ColorScale, ColorLogarithmicScale);
  registry.addElements(GeoFeature);
});

function legendGeometry(
  type: 'color' | 'colorLogarithmic',
  position: IColorScaleOptions['legend']['position'],
  align: IColorScaleOptions['legend']['align'],
  layoutPadding: typeof padding | number
) {
  const config: ChartConfiguration<'choropleth'> = {
    type: 'choropleth',
    data: {
      labels: ['A', 'B'],
      datasets: [
        {
          data: [
            { feature, value: 1 },
            { feature, value: 100 },
          ],
        },
      ],
    },
    options: {
      layout: { padding: layoutPadding },
      animation: false,
      scales: {
        projection: { axis: 'x', projection: 'equirectangular' } as Partial<IProjectionScaleOptions>,
        color: {
          type,
          axis: 'x',
          quantize: 1,
          legend: { ...baseDefaults.legend, position, align },
        } as Partial<IColorScaleOptions>,
      },
    },
  };
  const { ctx, chart } = createChart(config, 400, 250);
  const points: [number, number][] = [];
  const record = (x: number, y: number) => {
    const matrix = ctx.getTransform();
    points.push([matrix.a * x + matrix.c * y + matrix.e, matrix.b * x + matrix.d * y + matrix.f]);
  };
  vi.spyOn(ctx, 'fillRect').mockImplementation(record);
  vi.spyOn(ctx, 'fillText').mockImplementation((_, x, y) => record(x, y));

  try {
    chart.draw();
    return points;
  } finally {
    chart.destroy();
  }
}

test.each([
  ['color', 'top-left', 'right', 50, 35],
  ['color', 'bottom-left', 'left', 50, -20],
  ['color', 'right', 'right', -30, 7.5],
  ['color', 'left', 'left', 50, 7.5],
  ['colorLogarithmic', 'top', 'top', 10, 35],
  ['colorLogarithmic', 'bottom', 'bottom', 10, -20],
  ['colorLogarithmic', 'top-right', 'bottom', -30, 35],
  ['colorLogarithmic', 'bottom-right', 'top', -30, -20],
  ['color', { x: 80, y: 65 }, 'right', 0, 0],
] as const)('moves %s legend at %j with its chart area (%s)', (type, position, align, dx, dy) => {
  const unpadded = legendGeometry(type, position, align, 0);
  const padded = legendGeometry(type, position, align, padding);

  expect(unpadded.length).toBeGreaterThan(1);
  expect(padded).toHaveLength(unpadded.length);
  padded.forEach(([x, y], index) => {
    expect(x - unpadded[index][0]).toBeCloseTo(dx);
    expect(y - unpadded[index][1]).toBeCloseTo(dy);
  });
});
