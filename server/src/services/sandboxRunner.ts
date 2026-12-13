import vm from 'node:vm';
import initSqlJs from 'sql.js';
import { env } from '../config/env.js';
import { IChallenge } from '../models/Challenge.js';

export interface SandboxExecutionResult {
  status: 'passed' | 'failed' | 'error';
  executionTimeMs: number;
  outputSummary: string;
  columns?: string[];
  rows?: unknown[][];
  testResults: Array<{
    name: string;
    passed: boolean;
    actual?: string;
    expected?: string;
    error?: string;
  }>;
}

let sqlJsPromise: ReturnType<typeof initSqlJs> | null = null;
function getSqlEngine() {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs();
  }
  return sqlJsPromise;
}

const FORBIDDEN_SQL = /\b(drop|alter|attach|detach|pragma|vacuum|create\s+table|create\s+trigger|insert|update|delete|replace)\b/i;

function normalizeRows(rows: unknown[][]): string {
  return JSON.stringify(
    rows.map((r) => r.map((cell) => (cell === null || cell === undefined ? null : String(cell).trim())))
  );
}

async function runSqlChallenge(challenge: IChallenge, query: string): Promise<SandboxExecutionResult> {
  const start = Date.now();
  const trimmed = query.trim();

  if (!trimmed) {
    return {
      status: 'error',
      executionTimeMs: Date.now() - start,
      outputSummary: 'Please write a SQL query before running.',
      testResults: [{ name: 'Syntax check', passed: false, error: 'Empty query' }],
    };
  }

  if (FORBIDDEN_SQL.test(trimmed)) {
    return {
      status: 'error',
      executionTimeMs: Date.now() - start,
      outputSummary: 'Only read-only SELECT / WITH queries are permitted in SQL challenges.',
      testResults: [{ name: 'Read-only policy', passed: false, error: 'Write or DDL SQL statement blocked.' }],
    };
  }

  if (!challenge.sqlSetup) {
    return {
      status: 'error',
      executionTimeMs: Date.now() - start,
      outputSummary: 'Challenge SQL schema is missing.',
      testResults: [],
    };
  }

  const SQL = await getSqlEngine();
  const db = new SQL.Database();

  try {
    db.exec(challenge.sqlSetup.schemaSql);
    db.exec(challenge.sqlSetup.seedSql);

    // Strip trailing semicolons and only execute the first statement safely
    const firstStatement = trimmed.split(';').map((s) => s.trim()).filter(Boolean)[0] || '';
    const resultSets = db.exec(firstStatement);
    const elapsed = Date.now() - start;

    if (!resultSets.length) {
      return {
        status: 'failed',
        executionTimeMs: elapsed,
        outputSummary: 'Query executed, but returned 0 result sets.',
        columns: [],
        rows: [],
        testResults: [
          {
            name: 'Query output',
            passed: false,
            actual: '[]',
            expected: challenge.sqlSetup.expectedRowsJson,
          },
        ],
      };
    }

    const { columns, values } = resultSets[0];
    const expectedRows = JSON.parse(challenge.sqlSetup.expectedRowsJson) as unknown[][];
    const passed = normalizeRows(values) === normalizeRows(expectedRows);

    return {
      status: passed ? 'passed' : 'failed',
      executionTimeMs: elapsed,
      outputSummary: passed
        ? `All assertions passed (${values.length} rows returned in ${elapsed}ms).`
        : `Returned ${values.length} rows, expected ${expectedRows.length} rows.`,
      columns,
      rows: values.slice(0, 50),
      testResults: [
        {
          name: 'Result set match',
          passed,
          actual: JSON.stringify(values.slice(0, 5)),
          expected: JSON.stringify(expectedRows.slice(0, 5)),
        },
      ],
    };
  } catch (err) {
    return {
      status: 'error',
      executionTimeMs: Date.now() - start,
      outputSummary: (err as Error).message,
      testResults: [{ name: 'SQL Execution', passed: false, error: (err as Error).message }],
    };
  } finally {
    db.close();
  }
}

async function runJavascriptChallenge(
  challenge: IChallenge,
  code: string,
  mode: 'run' | 'submit'
): Promise<SandboxExecutionResult> {
  const start = Date.now();
  const cases = mode === 'run' ? challenge.testCases.filter((t) => !t.isHidden) : challenge.testCases;
  const targetCases = cases.length > 0 ? cases : challenge.testCases;

  const testResults: SandboxExecutionResult['testResults'] = [];
  let allPassed = true;

  for (const tc of targetCases) {
    try {
      const logs: string[] = [];
      const sandbox = {
        console: {
          log: (...args: unknown[]) => logs.push(args.map((a) => String(a)).join(' ')),
        },
        JSON,
        Math,
        Array,
        Object,
        String,
        Number,
        Boolean,
        Map,
        Set,
        parseInt,
        parseFloat,
      };
      const context = vm.createContext(sandbox);
      const wrapped = `
        "use strict";
        ${code}
        const __parsedInput = ${tc.input};
        const __fn = typeof solve === 'function' ? solve : null;
        if (!__fn) { throw new Error('Define a function named solve(...)'); }
        const __out = Array.isArray(__parsedInput) ? __fn(...__parsedInput) : __fn(__parsedInput);
        JSON.stringify(__out);
      `;
      const rawOut = vm.runInContext(wrapped, context, { timeout: 1500 }) as string;
      const actualNorm = rawOut ?? 'undefined';
      const expectedNorm = tc.expectedOutput.trim();
      const passed = actualNorm === expectedNorm;
      if (!passed) allPassed = false;

      testResults.push({
        name: tc.name,
        passed,
        actual: actualNorm,
        expected: expectedNorm,
      });
    } catch (err) {
      allPassed = false;
      testResults.push({
        name: tc.name,
        passed: false,
        error: (err as Error).message,
      });
    }
  }

  const elapsed = Date.now() - start;
  const passedCount = testResults.filter((t) => t.passed).length;
  return {
    status: allPassed ? 'passed' : 'failed',
    executionTimeMs: elapsed,
    outputSummary: `${passedCount}/${testResults.length} test cases passed in ${elapsed}ms.`,
    testResults,
  };
}

async function runExternalPiston(
  challenge: IChallenge,
  language: string,
  code: string,
  mode: 'run' | 'submit'
): Promise<SandboxExecutionResult> {
  const start = Date.now();
  const langMap: Record<string, { language: string; version: string }> = {
    python: { language: 'python', version: '3.10.0' },
    java: { language: 'java', version: '15.0.2' },
    cpp: { language: 'c++', version: '10.2.0' },
  };
  const target = langMap[language.toLowerCase()];
  if (!target) {
    return {
      status: 'error',
      executionTimeMs: Date.now() - start,
      outputSummary: `Unsupported language "${language}" for sandbox execution.`,
      testResults: [],
    };
  }

  const cases = mode === 'run' ? challenge.testCases.filter((t) => !t.isHidden) : challenge.testCases;
  const testResults: SandboxExecutionResult['testResults'] = [];
  let allPassed = true;

  for (const tc of cases) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const driverCode =
        language === 'python'
          ? `${code}\nimport json\n_inp = json.loads(${JSON.stringify(tc.input)})\n_res = solve(*_inp) if isinstance(_inp, list) else solve(_inp)\nprint(json.dumps(_res, separators=(',', ':')))`
          : code;

      const res = await fetch(env.PISTON_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          language: target.language,
          version: target.version,
          files: [{ content: driverCode }],
        }),
      });
      clearTimeout(timer);

      if (!res.ok) {
        allPassed = false;
        testResults.push({
          name: tc.name,
          passed: false,
          error: `Sandbox runner returned HTTP ${res.status}`,
        });
        continue;
      }

      const data = (await res.json()) as { run?: { stdout?: string; stderr?: string; code?: number } };
      const stdout = (data.run?.stdout || '').trim();
      const stderr = (data.run?.stderr || '').trim();

      if (stderr && !stdout) {
        allPassed = false;
        testResults.push({ name: tc.name, passed: false, error: stderr.slice(0, 300) });
      } else {
        const passed = stdout === tc.expectedOutput.trim();
        if (!passed) allPassed = false;
        testResults.push({
          name: tc.name,
          passed,
          actual: stdout,
          expected: tc.expectedOutput.trim(),
        });
      }
    } catch {
      clearTimeout(timer);
      allPassed = false;
      testResults.push({
        name: tc.name,
        passed: false,
        error: 'External sandbox unreachable. Use JavaScript or SQL for instant offline execution.',
      });
    }
  }

  const elapsed = Date.now() - start;
  const passedCount = testResults.filter((t) => t.passed).length;
  return {
    status: allPassed ? 'passed' : 'failed',
    executionTimeMs: elapsed,
    outputSummary: `${passedCount}/${testResults.length} test cases passed (${elapsed}ms).`,
    testResults,
  };
}

export async function executeChallengeCode(
  challenge: IChallenge,
  language: string,
  code: string,
  mode: 'run' | 'submit'
): Promise<SandboxExecutionResult> {
  if (challenge.domain === 'sql' || language.toLowerCase() === 'sql') {
    return runSqlChallenge(challenge, code);
  }
  if (language.toLowerCase() === 'javascript') {
    return runJavascriptChallenge(challenge, code, mode);
  }
  return runExternalPiston(challenge, language, code, mode);
}
