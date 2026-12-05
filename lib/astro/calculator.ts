const functionalOperations = {
  add: (left: number, right: number) => left + right,
  subtract: (left: number, right: number) => left - right,
  multiply: (left: number, right: number) => left * right,
  divide: (left: number, right: number) => left / right,
};

export type FunctionalOperation = keyof typeof functionalOperations;
export type AngleUnit = 'degrees' | 'radians';

export type Calculation =
  | {
      mode: 'functional';
      operation: FunctionalOperation;
      operands: [number, number];
    }
  | { mode: 'scientific'; operation: 'power'; operands: [number, number] }
  | {
      mode: 'scientific';
      operation: 'sqrt' | 'ln' | 'log10' | 'exp';
      operands: [number];
    }
  | {
      mode: 'scientific';
      operation: 'sin' | 'cos' | 'tan';
      operands: [number];
      angleUnit: AngleUnit;
    };

function finiteResult(value: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError('The calculation has no finite real result.');
  }
  return value;
}

export function calculate(input: Calculation): number {
  if (!input.operands.every(Number.isFinite)) {
    throw new RangeError('Operands must be finite numbers.');
  }

  if (input.mode === 'functional') {
    return finiteResult(
      functionalOperations[input.operation](...input.operands),
    );
  }

  switch (input.operation) {
    case 'power':
      return finiteResult(Math.pow(...input.operands));
    case 'sqrt':
    case 'ln':
    case 'log10':
    case 'exp': {
      const operation = input.operation === 'ln' ? 'log' : input.operation;
      return finiteResult(Math[operation](input.operands[0]));
    }
    case 'sin':
    case 'cos':
    case 'tan': {
      const [angle] = input.operands;
      const radians =
        input.angleUnit === 'degrees' ? (angle % 360) * (Math.PI / 180) : angle;
      const straightAngle = input.angleUnit === 'degrees' ? 180 : Math.PI;
      if (
        input.operation === 'tan' &&
        Math.abs(angle % straightAngle) === straightAngle / 2
      ) {
        throw new RangeError('Tangent is undefined at this angle.');
      }
      return finiteResult(Math[input.operation](radians));
    }
  }
}

export type BodyCalculation =
  | { solveFor: 'densityKgM3'; massKg: number; radiusKm: number }
  | { solveFor: 'massKg'; densityKgM3: number; radiusKm: number }
  | { solveFor: 'radiusKm'; massKg: number; densityKgM3: number };

const SPHERE_VOLUME_FACTOR_KM = (4 / 3) * Math.PI * 1e9;

function positive(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(
      'Mass, radius, and density must be positive finite numbers.',
    );
  }
  return value;
}

export function calculateBodyProperty(input: BodyCalculation): number {
  switch (input.solveFor) {
    case 'densityKgM3':
      return positive(
        positive(input.massKg) /
          (SPHERE_VOLUME_FACTOR_KM * positive(input.radiusKm) ** 3),
      );
    case 'massKg':
      return positive(
        positive(input.densityKgM3) *
          SPHERE_VOLUME_FACTOR_KM *
          positive(input.radiusKm) ** 3,
      );
    case 'radiusKm':
      return positive(
        Math.cbrt(
          positive(input.massKg) /
            positive(input.densityKgM3) /
            SPHERE_VOLUME_FACTOR_KM,
        ),
      );
  }
}
