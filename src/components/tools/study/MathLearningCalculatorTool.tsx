import React, { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Delete, ListChecks, Shapes } from 'lucide-react';
import {
  evaluateMathExpression,
  solveFractionOperation,
  solveGeometryShape,
  solveLinearEquation,
  solveRatioSplit,
} from '../../../utils/studyEngines';
import { MATH_PRACTICE_BANK } from '../../../tools/studyContentBank';
import { useWorkspace } from '../../../context/WorkspaceContext';
import type { MathPracticeTopic } from '../../../types/study';

type CalcTab = 'scientific' | 'solvers' | 'practice';

export const MathLearningCalculatorTool: React.FC = () => {
  const { studyProgress, updateStudyProgress } = useWorkspace();
  const [tab, setTab] = useState<CalcTab>('scientific');

  // Scientific calculator
  const [expr, setExpr] = useState('(12 + 8) * 3 - sqrt(144)');
  const [history, setHistory] = useState<Array<{ expr: string; result: string }>>([]);

  // Step-by-step solvers
  const [solverKind, setSolverKind] = useState<
    'fractions' | 'percentage' | 'ratio' | 'algebra' | 'geometry'
  >('fractions');

  const [frac, setFrac] = useState<{
    n1: number;
    d1: number;
    op: '+' | '-' | '*' | '/';
    n2: number;
    d2: number;
  }>({ n1: 2, d1: 3, op: '+', n2: 1, d2: 6 });

  const [pct, setPct] = useState({ base: 120, rate: 15, mode: 'increase' as 'of' | 'increase' | 'decrease' });
  const [ratio, setRatio] = useState({ a: 3, b: 5, total: 160 });
  const [alg, setAlg] = useState({ a: 4, b: -7, c: 21 });
  const [geo, setGeo] = useState<{
    shape: 'rectangle' | 'circle' | 'triangle' | 'cylinder' | 'sphere' | 'box';
    a: number;
    b: number;
    c: number;
  }>({ shape: 'cylinder', a: 5, b: 10, c: 4 });

  // Topic Practice
  const [topicFilter, setTopicFilter] = useState<'All' | MathPracticeTopic>('All');
  const [qIdx, setQIdx] = useState(0);
  const [selectedAns, setSelectedAns] = useState('');
  const [submittedAns, setSubmittedAns] = useState(false);

  const evalState = useMemo(() => evaluateMathExpression(expr), [expr]);

  const handleCalculate = () => {
    const res = evaluateMathExpression(expr);
    if (res.ok && res.formatted) {
      setHistory((prev) => [{ expr: expr.trim(), result: res.formatted! }, ...prev.slice(0, 9)]);
    }
  };

  const fracSol = useMemo(
    () => solveFractionOperation(frac.n1, frac.d1, frac.op, frac.n2, frac.d2),
    [frac]
  );
  const ratioSol = useMemo(() => solveRatioSplit(ratio.a, ratio.b, ratio.total), [ratio]);
  const algSol = useMemo(() => solveLinearEquation(alg.a, alg.b, alg.c), [alg]);
  const geoSol = useMemo(() => solveGeometryShape(geo.shape, geo.a, geo.b, geo.c), [geo]);

  const pctSteps = useMemo(() => {
    const part = Number(((pct.rate / 100) * pct.base).toFixed(4));
    if (pct.mode === 'of') {
      return {
        result: `${part}`,
        steps: [
          `Convert percentage to decimal: ${pct.rate}% = ${pct.rate / 100}`,
          `Multiply by base amount: ${pct.rate / 100} × ${pct.base} = ${part}`,
        ],
      };
    }
    const finalVal = pct.mode === 'increase' ? pct.base + part : pct.base - part;
    return {
      result: `${Number(finalVal.toFixed(4))}`,
      steps: [
        `Calculate ${pct.rate}% of ${pct.base}: (${pct.rate} / 100) × ${pct.base} = ${part}`,
        `${pct.mode === 'increase' ? 'Add to' : 'Subtract from'} base: ${pct.base} ${pct.mode === 'increase' ? '+' : '-'} ${part} = ${Number(finalVal.toFixed(4))}`,
      ],
    };
  }, [pct]);

  const filteredQuestions = useMemo(
    () =>
      topicFilter === 'All'
        ? MATH_PRACTICE_BANK
        : MATH_PRACTICE_BANK.filter((item) => item.topic === topicFilter),
    [topicFilter]
  );

  const activeQ = filteredQuestions[qIdx % Math.max(1, filteredQuestions.length)];

  const submitPractice = () => {
    if (!activeQ || !selectedAns || submittedAns) return;
    const isRight = selectedAns === activeQ.answer;
    setSubmittedAns(true);
    updateStudyProgress((prev) => ({
      ...prev,
      mathCorrect: prev.mathCorrect + (isRight ? 1 : 0),
      mathAttempted: prev.mathAttempted + 1,
    }));
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
          <button
            type="button"
            onClick={() => setTab('scientific')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
              tab === 'scientific'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" /> Scientific Calculator
          </button>
          <button
            type="button"
            onClick={() => setTab('solvers')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
              tab === 'solvers'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Shapes className="h-3.5 w-3.5" /> Step-by-Step Solvers
          </button>
          <button
            type="button"
            onClick={() => setTab('practice')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
              tab === 'practice'
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" /> Topic Practice ({studyProgress.mathCorrect}/{studyProgress.mathAttempted})
          </button>
        </div>
      </div>

      {tab === 'scientific' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
              <input
                type="text"
                value={expr}
                onChange={(e) => setExpr(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCalculate();
                }}
                placeholder="Type math expression e.g. 2^5 + sqrt(144) or sin(30)"
                className="w-full bg-transparent font-mono text-base sm:text-lg text-slate-900 dark:text-slate-100 focus:outline-none"
              />
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Degrees for sin/cos/tan · Safe local parser</span>
                <span
                  className={`font-mono text-lg font-bold tabular-nums ${
                    evalState.ok ? 'text-blue-600 dark:text-blue-400' : 'text-rose-500'
                  }`}
                >
                  {evalState.ok ? `= ${evalState.formatted}` : evalState.error}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {[
                'sqrt(',
                'cbrt(',
                'sin(',
                'cos(',
                'tan(',
                'log(',
                'ln(',
                '^',
                '(',
                ')',
                '7',
                '8',
                '9',
                '/',
                'pi',
                '4',
                '5',
                '6',
                '*',
                'e',
                '1',
                '2',
                '3',
                '-',
                '%',
                '0',
                '.',
                'abs(',
                '+',
              ].map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => setExpr((prev) => prev + tok)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 py-2.5 text-xs sm:text-sm font-mono font-semibold hover:border-blue-500"
                >
                  {tok}
                </button>
              ))}
              <button
                type="button"
                onClick={handleCalculate}
                className="rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
              >
                =
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setExpr((p) => p.slice(0, -1))}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-blue-500"
              >
                <Delete className="h-3.5 w-3.5" /> Backspace
              </button>
              <button
                type="button"
                onClick={() => setExpr('')}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:border-blue-500"
              >
                Clear
              </button>
            </div>
          </div>

          <aside className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Calculation History
            </h3>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500">
                Press = or Enter to save expressions and reuse them anytime.
              </p>
            ) : (
              <div className="space-y-2">
                {history.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setExpr(h.expr)}
                    className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 hover:border-blue-500"
                  >
                    <div className="font-mono text-xs text-slate-500 truncate">{h.expr}</div>
                    <div className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400">
                      = {h.result}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {tab === 'solvers' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['fractions', 'Fractions'],
                ['percentage', 'Percentages'],
                ['ratio', 'Ratios & Sharing'],
                ['algebra', 'Linear Algebra (ax+b=c)'],
                ['geometry', 'Geometry & Volume'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSolverKind(k)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  solverKind === k
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {solverKind === 'fractions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-col gap-1 w-20">
                  <input
                    type="number"
                    value={frac.n1}
                    onChange={(e) => setFrac({ ...frac, n1: Number(e.target.value) })}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-center text-sm font-mono"
                    aria-label="First numerator"
                  />
                  <div className="h-px bg-slate-400" />
                  <input
                    type="number"
                    value={frac.d1}
                    onChange={(e) => setFrac({ ...frac, d1: Number(e.target.value) })}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-center text-sm font-mono"
                    aria-label="First denominator"
                  />
                </div>
                <select
                  value={frac.op}
                  onChange={(e) => setFrac({ ...frac, op: e.target.value as '+' | '-' | '*' | '/' })}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-bold"
                >
                  <option value="+">+</option>
                  <option value="-">−</option>
                  <option value="*">×</option>
                  <option value="/">÷</option>
                </select>
                <div className="flex flex-col gap-1 w-20">
                  <input
                    type="number"
                    value={frac.n2}
                    onChange={(e) => setFrac({ ...frac, n2: Number(e.target.value) })}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-center text-sm font-mono"
                    aria-label="Second numerator"
                  />
                  <div className="h-px bg-slate-400" />
                  <input
                    type="number"
                    value={frac.d2}
                    onChange={(e) => setFrac({ ...frac, d2: Number(e.target.value) })}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-center text-sm font-mono"
                    aria-label="Second denominator"
                  />
                </div>
              </div>
              <StepBox title={fracSol.result} steps={fracSol.steps} error={fracSol.error} />
            </div>
          )}

          {solverKind === 'percentage' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-500">Operation</span>
                  <select
                    value={pct.mode}
                    onChange={(e) => setPct({ ...pct, mode: e.target.value as 'of' | 'increase' | 'decrease' })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    <option value="of">% of Amount</option>
                    <option value="increase">Increase by %</option>
                    <option value="decrease">Decrease by %</option>
                  </select>
                </label>
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-500">Rate (%)</span>
                  <input
                    type="number"
                    value={pct.rate}
                    onChange={(e) => setPct({ ...pct, rate: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-500">Base Value</span>
                  <input
                    type="number"
                    value={pct.base}
                    onChange={(e) => setPct({ ...pct, base: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </label>
              </div>
              <StepBox title={pctSteps.result} steps={pctSteps.steps} />
            </div>
          )}

          {solverKind === 'ratio' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-500">Part A</span>
                  <input
                    type="number"
                    value={ratio.a}
                    onChange={(e) => setRatio({ ...ratio, a: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-500">Part B</span>
                  <input
                    type="number"
                    value={ratio.b}
                    onChange={(e) => setRatio({ ...ratio, b: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-500">Total Amount to Share</span>
                  <input
                    type="number"
                    value={ratio.total}
                    onChange={(e) => setRatio({ ...ratio, total: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </label>
              </div>
              <StepBox title={ratioSol.result} steps={ratioSol.steps} error={ratioSol.error} />
            </div>
          )}

          {solverKind === 'algebra' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-sm font-mono">
                <input
                  type="number"
                  value={alg.a}
                  onChange={(e) => setAlg({ ...alg, a: Number(e.target.value) })}
                  className="w-20 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <span>x +</span>
                <input
                  type="number"
                  value={alg.b}
                  onChange={(e) => setAlg({ ...alg, b: Number(e.target.value) })}
                  className="w-20 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
                <span>=</span>
                <input
                  type="number"
                  value={alg.c}
                  onChange={(e) => setAlg({ ...alg, c: Number(e.target.value) })}
                  className="w-20 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                />
              </div>
              <StepBox title={algSol.result} steps={algSol.steps} error={algSol.error} />
            </div>
          )}

          {solverKind === 'geometry' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-500">Shape</span>
                  <select
                    value={geo.shape}
                    onChange={(e) =>
                      setGeo({
                        ...geo,
                        shape: e.target.value as 'rectangle' | 'circle' | 'triangle' | 'cylinder' | 'sphere' | 'box',
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    <option value="rectangle">Rectangle (Area & Perimeter)</option>
                    <option value="circle">Circle (Area & Circumference)</option>
                    <option value="triangle">Triangle (Area)</option>
                    <option value="cylinder">Cylinder (Volume & Surface)</option>
                    <option value="sphere">Sphere (Volume & Surface)</option>
                    <option value="box">Rectangular Prism (Volume)</option>
                  </select>
                </label>
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-500">
                    {geo.shape === 'circle' || geo.shape === 'sphere' || geo.shape === 'cylinder'
                      ? 'Radius (r)'
                      : geo.shape === 'triangle'
                        ? 'Base (b)'
                        : 'Length (l)'}
                  </span>
                  <input
                    type="number"
                    value={geo.a}
                    onChange={(e) => setGeo({ ...geo, a: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </label>
                {geo.shape !== 'circle' && geo.shape !== 'sphere' && (
                  <label className="text-xs space-y-1">
                    <span className="font-semibold text-slate-500">
                      {geo.shape === 'cylinder' || geo.shape === 'triangle' ? 'Height (h)' : 'Width (w)'}
                    </span>
                    <input
                      type="number"
                      value={geo.b}
                      onChange={(e) => setGeo({ ...geo, b: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                    />
                  </label>
                )}
                {geo.shape === 'box' && (
                  <label className="text-xs space-y-1">
                    <span className="font-semibold text-slate-500">Height (h)</span>
                    <input
                      type="number"
                      value={geo.c}
                      onChange={(e) => setGeo({ ...geo, c: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                    />
                  </label>
                )}
              </div>
              <StepBox title={geoSol.result} steps={geoSol.steps} error={geoSol.error} />
            </div>
          )}
        </div>
      )}

      {tab === 'practice' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={topicFilter}
              onChange={(e) => {
                setTopicFilter(e.target.value as 'All' | MathPracticeTopic);
                setQIdx(0);
                setSelectedAns('');
                setSubmittedAns(false);
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold"
            >
              <option value="All">All Math Topics</option>
              <option value="Arithmetic">Arithmetic</option>
              <option value="Fractions & Decimals">Fractions & Decimals</option>
              <option value="Percentages & Ratios">Percentages & Ratios</option>
              <option value="Powers & Roots">Powers & Roots</option>
              <option value="Algebra">Algebra</option>
              <option value="Geometry & Volume">Geometry & Volume</option>
            </select>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              Problem {(qIdx % filteredQuestions.length) + 1} / {filteredQuestions.length}
            </span>
          </div>

          {activeQ && (
            <div className="space-y-4">
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                {activeQ.topic} · {activeQ.difficulty}
              </div>
              <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                {activeQ.prompt}
              </h3>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {activeQ.options?.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={submittedAns}
                    onClick={() => setSelectedAns(opt)}
                    className={`text-left rounded-xl border px-4 py-3 text-sm font-medium transition ${
                      selectedAns === opt
                        ? submittedAns
                          ? opt === activeQ.answer
                            ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40'
                            : 'border-rose-600 bg-rose-50 dark:bg-rose-950/40'
                          : 'border-blue-600 bg-blue-50 dark:bg-blue-950/50'
                        : submittedAns && opt === activeQ.answer
                          ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20'
                          : 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>

              {submittedAns && (
                <StepBox
                  title={
                    selectedAns === activeQ.answer
                      ? `Correct! Answer: ${activeQ.answer}`
                      : `Correct Answer: ${activeQ.answer}`
                  }
                  steps={activeQ.steps}
                />
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setQIdx((p) => (p + 1) % filteredQuestions.length);
                    setSelectedAns('');
                    setSubmittedAns(false);
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold hover:border-blue-500"
                >
                  Next Problem
                </button>
                {!submittedAns && (
                  <button
                    type="button"
                    disabled={!selectedAns}
                    onClick={submitPractice}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Check Solution
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const StepBox: React.FC<{ title: string; steps: string[]; error?: string }> = ({
  title,
  steps,
  error,
}) => (
  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2">
    <div className={`text-sm font-bold ${error ? 'text-rose-600' : 'text-blue-600 dark:text-blue-400'}`}>
      {error || title}
    </div>
    {steps.length > 0 && (
      <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 dark:text-slate-300">
        {steps.map((s, idx) => (
          <li key={idx}>{s}</li>
        ))}
      </ol>
    )}
  </div>
);
