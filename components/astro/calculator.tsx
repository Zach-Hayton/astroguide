'use client';

import { useState } from 'react';

export default function Calculator() {
    const [mode, setMode] = useState('scientific');
    const [equation, setEquation] = useState('hydrostatic');

    const [mass, setMass] = useState('');
    const [radius, setRadius] = useState('');
    const [density, setDensity] = useState('');

    const [opacityMass, setOpacityMass] = useState('');
    const [opacity, setOpacity] = useState('');

    const [freefallDensity, setFreefallDensity] = useState('');

    const [result, setResult] = useState('');

    const G = 6.67430e-11;
    const c = 299792458;

    function calculateHydrostatic() {
        const m = Number(mass);
        const r = Number(radius);
        const rho = Number(density);

        if (mass === '' || radius === '' || density === '') {
            setResult('Please enter all values.');
            return;
        }

        if (m <= 0 || r <= 0 || rho <= 0) {
            setResult('Please enter values greater than zero.');
            return;
        }

        const pressureGradient = -(G * m * rho) / (r * r);
        const massGradient = 4 * Math.PI * r * r * rho;

        setResult(
            'Pressure gradient: ' + pressureGradient.toExponential(4) +
            ' Pa/m | Mass gradient: ' + massGradient.toExponential(4) + ' kg/m'
        );
    }

    function calculateEddington() {
        const m = Number(opacityMass);
        const k = Number(opacity);

        if (opacityMass === '' || opacity === '') {
            setResult('Please enter all values.');
            return;
        }

        if (m <= 0 || k <= 0) {
            setResult('Please enter values greater than zero.');
            return;
        }

        const luminosity = (4 * Math.PI * G * m * c) / k;

        setResult('Eddington Luminosity: ' + luminosity.toExponential(4) + ' W');
    }

    function calculateFreefall() {
        const rho = Number(freefallDensity);

        if (freefallDensity === '') {
            setResult('Please enter density.');
            return;
        }

        if (rho <= 0) {
            setResult('Please enter a value greater than zero.');
            return;
        }

        const time = Math.sqrt((3 * Math.PI) / (32 * G * rho));

        setResult('Free-fall Time: ' + time.toExponential(4) + ' seconds');
    }

    return (
        <div className="calculator-content">

            <div className="calculator-modes">
                <button
                    className={mode === 'scientific' ? 'selected' : ''}
                    onClick={() => setMode('scientific')}
                >
                    Scientific
                </button>

                <button
                    className={mode === 'functional' ? 'selected' : ''}
                    onClick={() => setMode('functional')}
                >
                    Functional
                </button>
            </div>

            {mode === 'scientific' ? (
                <div>
                    <label>Select equation:</label>

                    <select
                        value={equation}
                        onChange={(e) => {
                            setEquation(e.target.value);
                            setResult('');
                        }}
                    >
                        <option value="hydrostatic">Hydrostatic Equilibrium</option>
                        <option value="eddington">Eddington Luminosity</option>
                        <option value="freefall">Free-fall Time</option>
                    </select>

                    {equation === 'hydrostatic' && (
                        <div className="equation-section">
                            <p>dp/dr = -Gm(r)ρ(r) / r²</p>
                            <p>dm/dr = 4πr²ρ</p>

                            <div className="calculator-fields">
                                <div className="calculator-field">
                                    <label>Mass (kg):</label>
                                    <input
                                        type="number"
                                        value={mass}
                                        onChange={(e) => setMass(e.target.value)}
                                        placeholder="Enter mass"
                                    />
                                </div>

                                <div className="calculator-field">
                                    <label>Radius (m):</label>
                                    <input
                                        type="number"
                                        value={radius}
                                        onChange={(e) => setRadius(e.target.value)}
                                        placeholder="Enter radius"
                                    />
                                </div>

                                <div className="calculator-field">
                                    <label>Density (kg/m³):</label>
                                    <input
                                        type="number"
                                        value={density}
                                        onChange={(e) => setDensity(e.target.value)}
                                        placeholder="Enter density"
                                    />
                                </div>
                            </div>

                            <button onClick={calculateHydrostatic}>
                                Calculate
                            </button>
                        </div>
                    )}

                    {equation === 'eddington' && (
                        <div className="equation-section">
                            <p>L = 4πGMc / κ</p>

                            <div className="calculator-fields">
                                <div className="calculator-field">
                                    <label>Mass (kg):</label>
                                    <input
                                        type="number"
                                        value={opacityMass}
                                        onChange={(e) => setOpacityMass(e.target.value)}
                                        placeholder="Enter mass"
                                    />
                                </div>

                                <div className="calculator-field">
                                    <label>Opacity (m²/kg):</label>
                                    <input
                                        type="number"
                                        value={opacity}
                                        onChange={(e) => setOpacity(e.target.value)}
                                        placeholder="Enter opacity"
                                    />
                                </div>
                            </div>

                            <button onClick={calculateEddington}>
                                Calculate
                            </button>
                        </div>
                    )}

                    {equation === 'freefall' && (
                        <div className="equation-section">
                            <p>T = √(3π / 32Gρ)</p>

                            <div className="calculator-fields">
                                <div className="calculator-field">
                                    <label>Density (kg/m³):</label>
                                    <input
                                        type="number"
                                        value={freefallDensity}
                                        onChange={(e) => setFreefallDensity(e.target.value)}
                                        placeholder="Enter density"
                                    />
                                </div>
                            </div>

                            <button onClick={calculateFreefall}>
                                Calculate
                            </button>
                        </div>
                    )}

                    {result && (
                        <div className="calculator-result">
                            {result}
                        </div>
                    )}
                </div>
            ) : (
                <div>
                </div>
            )}

        </div>
    );
}
