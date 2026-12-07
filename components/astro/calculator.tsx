'use client';

import { useEffect, useState, type SubmitEvent } from 'react';
import {
  calculate,
  calculateAstrophysics,
  GRAVITATIONAL_CONSTANT,
  LIGHT_SPEED_M_S,
  type AngleUnit,
  type Calculation,
  type ScientificResult,
} from '@/lib/astro/calculator';
import {
  getBodyProperties,
  listCalculatorBodies,
  type BodyProperties,
} from '@/lib/astro/body-properties';

const equations = {
  hydrostatic: {
    name: 'Hydrostatic Equilibrium',
    formula: 'dp/dr = −Gm(r)ρ(r)/r² · dm/dr = 4πr²ρ(r)',
  },
  eddington: {
    name: 'Eddington Luminosity',
    formula: 'Lₑdd = 4πGMc/κ',
  },
  freefall: {
    name: 'Free-fall Time',
    formula: 'Tff = √(3π/32Gρ)',
  },
};
type Equation = keyof typeof equations;

const fields = {
  mass: 'Mass (kg)',
  radius: 'Radius (m)',
  density: 'Density (kg/m³)',
  opacity: 'Opacity (m²/kg)',
  thickness: 'Shell thickness Δr (m, optional)',
};
type Field = keyof typeof fields;

function numberFrom(value: string, label: string, positive = false) {
  if (!value.trim()) throw new Error(`Enter ${label.toLowerCase()}.`);
  const number = Number(value);
  if (!Number.isFinite(number) || (positive && number <= 0)) {
    throw new Error(
      `${label} must be ${positive ? 'a positive' : 'a'} finite number.`,
    );
  }
  return number;
}

function ScientificCalculator() {
  const [equation, setEquation] = useState<Equation>('hydrostatic');
  const [bodyId, setBodyId] = useState('');
  const [body, setBody] = useState<BodyProperties | null>(null);

  useEffect(() => {
    if (!bodyId) return;
    let cancelled = false;
    void getBodyProperties(bodyId).then((properties) => {
      if (!cancelled) setBody(properties);
    });
    return () => {
      cancelled = true;
    };
  }, [bodyId]);

  return (
    <>
      <div className="calculator-selectors">
        <label htmlFor="calculator-equation">Equation</label>
        <select
          id="calculator-equation"
          value={equation}
          onChange={(event) => setEquation(event.target.value as Equation)}
        >
          {Object.entries(equations).map(([id, item]) => (
            <option key={id} value={id}>
              {item.name}
            </option>
          ))}
        </select>
        <label htmlFor="calculator-body">Body</label>
        <select
          id="calculator-body"
          value={bodyId}
          onChange={(event) => {
            setBody(null);
            setBodyId(event.target.value);
          }}
        >
          <option value="">Custom body · enter values</option>
          {listCalculatorBodies().map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <ScientificForm
        key={`${equation}:${bodyId}`}
        equation={equation}
        body={body}
      />
    </>
  );
}

function ScientificForm({
  equation,
  body,
}: {
  equation: Equation;
  body: BodyProperties | null;
}) {
  const [inputs, setInputs] = useState<Partial<Record<Field, string>>>({});
  const [uniform, setUniform] = useState(false);
  const [results, setResults] = useState<ScientificResult[]>([]);
  const [error, setError] = useState('');

  const surfaceRadius =
    body?.radiusKm != null
      ? Number((body.radiusKm * 1000).toPrecision(14))
      : undefined;
  const radius = inputs.radius ?? String(surfaceRadius ?? '');
  const atSurface =
    surfaceRadius !== undefined && Number(radius) === surfaceRadius;
  const meanDensity = body?.densityKgM3 ?? undefined;
  const radiusFraction = surfaceRadius ? Number(radius) / surfaceRadius : 0;
  const enclosedMass =
    uniform && body?.massKg != null && radiusFraction > 0 && radiusFraction <= 1
      ? body.massKg * radiusFraction ** 3 || undefined
      : undefined;

  const defaults: Record<Field, string> = {
    radius,
    mass: String(
      (equation === 'hydrostatic'
        ? (enclosedMass ?? (atSurface ? body?.massKg : null))
        : body?.massKg) ?? '',
    ),
    density: String(
      (equation === 'freefall' || uniform ? meanDensity : undefined) ?? '',
    ),
    opacity: '',
    thickness: '',
  };

  const fieldList: Field[] =
    equation === 'hydrostatic'
      ? ['mass', 'radius', 'density', 'thickness']
      : equation === 'eddington'
        ? ['mass', 'opacity']
        : ['density'];
  const value = (field: Field) => inputs[field] ?? defaults[field];
  const requiredNumber = (field: Field) =>
    numberFrom(value(field), fields[field], true);

  function clearResult() {
    setResults([]);
    setError('');
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    clearResult();
    try {
      if (equation === 'hydrostatic') {
        const radiusM = requiredNumber('radius');
        if (surfaceRadius !== undefined && radiusM > surfaceRadius) {
          throw new Error(
            'Radius must be within the selected body. Choose Custom body to use a different radius.',
          );
        }
        setResults(
          calculateAstrophysics({
            equation,
            massKg: requiredNumber('mass'),
            radiusM,
            densityKgM3: requiredNumber('density'),
            shellThicknessM: value('thickness').trim()
              ? requiredNumber('thickness')
              : undefined,
          }),
        );
      } else if (equation === 'eddington') {
        setResults(
          calculateAstrophysics({
            equation,
            massKg: requiredNumber('mass'),
            opacityM2Kg: requiredNumber('opacity'),
          }),
        );
      } else {
        setResults(
          calculateAstrophysics({
            equation,
            densityKgM3: requiredNumber('density'),
          }),
        );
      }
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : 'Calculation failed.',
      );
    }
  }

  return (
    <form onSubmit={submit} className="calculator-form" noValidate>
      <p className="calculator-formula">{equations[equation].formula}</p>
      <p className="calculator-note">
        {equation === 'hydrostatic'
          ? 'Use the enclosed mass and local density at radius r. The negative pressure gradient means pressure decreases outward.'
          : equation === 'eddington'
            ? 'Enter the mass opacity κ for the material. The calculation assumes spherical symmetry and constant opacity.'
            : 'Uses the mean density of a uniform, pressureless sphere initially at rest.'}
      </p>
      {equation === 'hydrostatic' && meanDensity !== undefined && (
        <label className="calculator-option">
          <input
            type="checkbox"
            checked={uniform}
            onChange={(event) => {
              setUniform(event.target.checked);
              clearResult();
            }}
          />
          Estimate interior values using uniform density
        </label>
      )}
      <div className="calculator-fields">
        {fieldList.map((field) => (
          <div key={field} className="calculator-field">
            <label htmlFor={`scientific-${field}`}>
              {field === 'mass' && equation === 'hydrostatic'
                ? 'Enclosed mass (kg)'
                : fields[field]}
            </label>
            <input
              id={`scientific-${field}`}
              type="number"
              step="any"
              value={value(field)}
              onChange={(event) => {
                setInputs({ ...inputs, [field]: event.target.value });
                clearResult();
              }}
            />
            {inputs[field] === undefined && defaults[field] && (
              <small>
                {field === 'density' || (field === 'mass' && uniform)
                  ? 'Calculated from catalog values'
                  : 'From body catalog'}
              </small>
            )}
          </div>
        ))}
      </div>
      <button type="submit">Calculate</button>
      {error && (
        <p role="alert" className="calculator-result calculator-error">
          {error}
        </p>
      )}
      {results.length > 0 && (
        <output className="calculator-result">
          {results.map(({ label, value, unit }) => (
            <span key={label}>
              {label}{' '}
              <strong>
                {value.toExponential(4)} {unit}
              </strong>
            </span>
          ))}
        </output>
      )}
      <p className="calculator-note">
        G = {GRAVITATIONAL_CONSTANT.toExponential(5)} m³ kg⁻¹ s⁻²
        {equation === 'eddington' &&
          ` · c = ${LIGHT_SPEED_M_S.toLocaleString('en-US')} m/s`}
      </p>
      {body && (
        <ul className="calculator-sources">
          {body.sources.map((url, index) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noreferrer">
                {body.name} catalog source
                {body.sources.length > 1 ? ` ${index + 1}` : ''}
              </a>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

const operations = {
  add: 'Add (+)',
  subtract: 'Subtract (−)',
  multiply: 'Multiply (×)',
  divide: 'Divide (÷)',
  power: 'Power (xʸ)',
  sqrt: 'Square root (√x)',
  ln: 'Natural logarithm (ln)',
  log10: 'Logarithm (base 10)',
  exp: 'Exponential (eˣ)',
  sin: 'Sine',
  cos: 'Cosine',
  tan: 'Tangent',
} satisfies Record<Calculation['operation'], string>;
type Operation = keyof typeof operations;

function FunctionalCalculator() {
  const [operation, setOperation] = useState<Operation>('add');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [angleUnit, setAngleUnit] = useState<AngleUnit>('degrees');
  const [result, setResult] = useState<number>();
  const [error, setError] = useState('');
  const binary =
    operation === 'add' ||
    operation === 'subtract' ||
    operation === 'multiply' ||
    operation === 'divide' ||
    operation === 'power';
  const trig =
    operation === 'sin' || operation === 'cos' || operation === 'tan';

  function clearResult() {
    setResult(undefined);
    setError('');
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    clearResult();
    try {
      const operand = numberFrom(first, 'First number');
      if (binary) {
        const operands: [number, number] = [
          operand,
          numberFrom(second, 'Second number'),
        ];
        setResult(
          calculate(
            operation === 'power'
              ? { mode: 'scientific', operation, operands }
              : { mode: 'functional', operation, operands },
          ),
        );
      } else if (trig) {
        setResult(
          calculate({
            mode: 'scientific',
            operation,
            operands: [operand],
            angleUnit,
          }),
        );
      } else {
        setResult(
          calculate({ mode: 'scientific', operation, operands: [operand] }),
        );
      }
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : 'Calculation failed.',
      );
    }
  }

  return (
    <form onSubmit={submit} className="calculator-form" noValidate>
      <label htmlFor="calculator-operation">Operation</label>
      <select
        id="calculator-operation"
        value={operation}
        onChange={(event) => {
          setOperation(event.target.value as Operation);
          clearResult();
        }}
      >
        {Object.entries(operations).map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
      <label htmlFor="calculator-first">
        {trig ? 'Angle' : binary ? 'First number' : 'Number'}
      </label>
      <input
        id="calculator-first"
        type="number"
        step="any"
        value={first}
        onChange={(event) => {
          setFirst(event.target.value);
          clearResult();
        }}
      />
      {binary && (
        <>
          <label htmlFor="calculator-second">Second number</label>
          <input
            id="calculator-second"
            type="number"
            step="any"
            value={second}
            onChange={(event) => {
              setSecond(event.target.value);
              clearResult();
            }}
          />
        </>
      )}
      {trig && (
        <>
          <label htmlFor="calculator-angle-unit">Angle unit</label>
          <select
            id="calculator-angle-unit"
            value={angleUnit}
            onChange={(event) => {
              setAngleUnit(event.target.value as AngleUnit);
              clearResult();
            }}
          >
            <option value="degrees">Degrees</option>
            <option value="radians">Radians</option>
          </select>
        </>
      )}
      <button type="submit">Calculate</button>
      {error && (
        <p role="alert" className="calculator-result calculator-error">
          {error}
        </p>
      )}
      {result !== undefined && (
        <output className="calculator-result">
          Result <strong>{Number(result.toPrecision(12)).toString()}</strong>
        </output>
      )}
    </form>
  );
}

export default function Calculator() {
  const [mode, setMode] = useState<'scientific' | 'functional'>('scientific');
  return (
    <div className="calculator-content">
      <fieldset className="calculator-modes" aria-label="Calculator mode">
        <button
          type="button"
          aria-pressed={mode === 'scientific'}
          className={mode === 'scientific' ? 'selected' : ''}
          onClick={() => setMode('scientific')}
        >
          Scientific
        </button>
        <button
          type="button"
          aria-pressed={mode === 'functional'}
          className={mode === 'functional' ? 'selected' : ''}
          onClick={() => setMode('functional')}
        >
          Functional
        </button>
      </fieldset>
      {mode === 'scientific' ? (
        <ScientificCalculator />
      ) : (
        <FunctionalCalculator />
      )}
    </div>
  );
}
