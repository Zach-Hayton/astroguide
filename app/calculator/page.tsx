import Calculator from '@/components/astro/calculator';
import Header from '@/components/astro/header';

export default function CalculatorPage() {
    return (
        <main className="catalog-page calculator-page">
            <Header active="calculator" />

            <section className="catalog-content">
                <div className="catalog-intro">
                    <div>
                        <h1>Astrophysics Calculator</h1>
                    </div>
                </div>

                <Calculator />
            </section>
        </main>
    );
}