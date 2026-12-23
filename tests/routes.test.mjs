import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const routes = JSON.parse(html.match(/window\.PUBLIC_ROUTES=(.*);/)[1]);
const distance = (a, b) => Math.hypot((a[0] - b[0]) * 98_600, (a[1] - b[1]) * 111_200);

for (const [name, count] of Object.entries({classic: 10, recommended: 13, full: 15})) {
  test(name + ' geometry starts and ends at listed displays and follows their order', () => {
    const {points, geometry, legs, meters, seconds} = routes[name];
    assert.equal(points.length, count);
    assert.equal(new Set(points.map(point => point.address)).size, count);
    assert.equal(legs.length, count - 1);
    assert.ok(Math.abs(legs.reduce((total, leg) => total + leg.seconds, 0) - seconds) < 0.02);
    assert.ok(Math.abs(legs.reduce((total, leg) => total + leg.meters, 0) - meters) < 0.02);
    let previous = 0;
    for (const {lng, lat} of points) {
      const near = geometry.findIndex((point, index) => index >= previous && distance(point, [lng, lat]) < 40);
      assert.ok(near >= previous);
      previous = near;
    }
    assert.ok(distance(geometry[0], [points[0].lng, points[0].lat]) < 40);
    assert.ok(distance(geometry.at(-1), [points.at(-1).lng, points.at(-1).lat]) < 40);
    const length = geometry.slice(1).reduce((total, point, i) => total + distance(point, geometry[i]), 0);
    assert.ok(Math.abs(length - meters) < meters * 0.01);
  });
}

test('the shorter routes use the same address keys as the full route', () => {
  const full = new Map(routes.full.points.map(point => [point.address, point]));
  for (const name of ['classic', 'recommended']) {
    for (const point of routes[name].points) assert.deepEqual(point, full.get(point.address));
  }
});
