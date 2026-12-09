import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getBodyProperties, listCalculatorBodies } from '../lib/astro/body-properties.ts';
import { evaluateExpression } from '../lib/astro/calculator-expression.ts';
import { calculateAstrophysics, calculateBodyProperty } from '../lib/astro/calculator.ts';

for (const [expression, expected] of [
  ['2 + 3 × 4', 14],
  ['(2 + 3) × 4', 20],
  ['8 ÷ 4 ÷ 2', 1],
  ['2^3^2', 512],
  ['−2^2', -4],
  ['2^-3', 0.125],
  ['√(9) + 1.2e2 + .5', 123.5],
  ['log(1000) + ln(e) + exp(0)', 5],
]) {
  test(`evaluates ${expression}`, () => {
    assert.equal(evaluateExpression(expression, 'degrees'), expected);
  });
}

test('supports degrees and radians at the same physical angle', () => {
  assert.ok(Math.abs(evaluateExpression('sin(30)', 'degrees') - 0.5) < 1e-12);
  assert.ok(Math.abs(evaluateExpression('sin(π/6)', 'radians') - 0.5) < 1e-12);
});

for (const expression of ['', '2 +', '2 3', 'sqrt(9', 'unknown(2)']) {
  test(`rejects malformed expression ${JSON.stringify(expression)}`, () => {
    assert.throws(() => evaluateExpression(expression, 'degrees'), SyntaxError);
  });
}

for (const expression of ['1/0', 'sqrt(-1)', 'ln(0)', 'tan(90)', 'exp(1000)']) {
  test(`rejects a non-finite or undefined result for ${expression}`, () => {
    assert.throws(() => evaluateExpression(expression, 'degrees'), RangeError);
  });
}

test('solves for sphere mass, density and radius consistently in SI units', () => {
  const radiusKm = 2;
  const densityKgM3 = 3000;
  const massKg = calculateBodyProperty({ solveFor: 'massKg', densityKgM3, radiusKm });
  assert.ok(Math.abs(massKg / (32e12 * Math.PI) - 1) < 1e-12);
  assert.ok(Math.abs(calculateBodyProperty({ solveFor: 'densityKgM3', massKg, radiusKm }) - densityKgM3) < 1e-9);
  assert.ok(Math.abs(calculateBodyProperty({ solveFor: 'radiusKm', massKg, densityKgM3 }) - radiusKm) < 1e-12);
});

test('rejects zero, negative and non-finite body properties', () => {
  for (const radiusKm of [0, -1, NaN, Infinity]) {
    assert.throws(() => calculateBodyProperty({ solveFor: 'massKg', densityKgM3: 1000, radiusKm }), RangeError);
  }
});

test('looks up a normalized Earth ID and handles unknown IDs', async () => {
  const earth = await getBodyProperties(' EaRtH ');
  assert.equal(earth.name, 'Earth');
  assert.ok(earth.densityKgM3 > 5500 && earth.densityKgM3 < 5520);
  assert.ok(earth.sources.length > 0);
  assert.equal(await getBodyProperties('unknown'), null);
  const bodies = listCalculatorBodies();
  assert.equal(new Set(bodies.map(({ id }) => id)).size, bodies.length);
});

test('reports hydrostatic gradients and optional shell changes with units', () => {
  const input = { equation: 'hydrostatic', massKg: 5e24, radiusM: 6e6, densityKgM3: 5500 };
  const [pressure, mass, pressureChange, shellMass] = calculateAstrophysics({ ...input, shellThicknessM: 10 });
  assert.deepEqual([pressure.unit, mass.unit, pressureChange.unit, shellMass.unit], ['Pa/m', 'kg/m', 'Pa', 'kg']);
  assert.ok(pressure.value < 0 && mass.value > 0);
  assert.equal(pressureChange.value, pressure.value * 10);
  assert.equal(shellMass.value, mass.value * 10);
  assert.equal(calculateAstrophysics(input).length, 2);
});

test('scales free-fall time with density and Eddington luminosity with mass', () => {
  const freefall = densityKgM3 => calculateAstrophysics({ equation: 'freefall', densityKgM3 })[0];
  const luminosity = massKg => calculateAstrophysics({ equation: 'eddington', massKg, opacityM2Kg: .034 })[0];
  assert.equal(freefall(1).unit, 's');
  assert.equal(freefall(4).value * 2, freefall(1).value);
  assert.equal(luminosity(1e30).unit, 'W');
  assert.equal(luminosity(2e30).value, 2 * luminosity(1e30).value);
  assert.throws(() => freefall(0), RangeError);
});
