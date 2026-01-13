import { generateObject, type LanguageModelUsage } from "ai";
import dotenv from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import PQueue from "p-queue";
import { z } from "zod";

//#region Consts

const BENCHMARK_PATH = fileURLToPath(import.meta.url);
const BENCHMARK_DIR = path.dirname(BENCHMARK_PATH);
const ROOT_DIR = path.resolve(BENCHMARK_DIR, "../..");

const MODEL_ID = "openai/gpt-5-mini";
const TEMPERATURE = 0;
const TOP_P = 1.0;
const TOP_K = 1;

const argv = process.argv.slice(2);
const DEBUG = argv.includes("--debug");
const EXAMPLE_NAME = getFlagValue("--example", "mini");
const { suite: PARALLEL_REQUESTS, granular: PARALLEL_EXAMPLE_REQUESTS } =
  parseParallelFlag(getFlagValue("--parallel", "10"));
const TIMES = Number(getFlagValue("--times", "5"));
const INTERACTIVE = !DEBUG && process.stdout.isTTY && !process.env.CI;

const PRICES = {
  "openai/gpt-5-nano": {
    input: 0.05 / 1_000_000, // $0.050 / MTok
    output: 0.4 / 1_000_000, // $0.400 / MTok
    cacheWrite: 0.05 / 1_000_000, // assume write priced as input
    cacheRead: 0.005 / 1_000_000, // $0.005 / MTok cached read
  },
  "openai/gpt-5-mini": {
    input: 0.25 / 1_000_000, // $0.225 / MTok
    output: 2.0 / 1_000_000, // $2.000 / MTok
    cacheWrite: 0.25 / 1_000_000, // assume write priced as input
    cacheRead: 0.025 / 1_000_000, // $0.025 / MTok cached read
  },
};

const PRICE_PER_TOKEN = PRICES[MODEL_ID];

//#endregion

//#region Env

{
  const envPath = path.resolve(ROOT_DIR, ".env.local");
  dotenv.config({ path: envPath });
}

//#endregion

async function main() {
  const suites: Suite[] = await Promise.all([
    batchedSuite(BENCHMARK_DIR, EXAMPLE_NAME),
    granularSuite(BENCHMARK_DIR, EXAMPLE_NAME),
  ]);
  const suiteResults: SuiteStats[] = suites.map((suite) => ({
    ...initSuiteStats(suite.expected),
    name: suite.name,
  }));

  renderProgress(suiteResults);

  await Promise.all(
    suites.map((suite, idx) =>
      runSuite(suite, suiteResults[idx]!, suiteResults)
    )
  );

  clearProgress();

  if (DEBUG) {
    console.log("---");
    console.log("");
  }

  printSummary(suiteResults);
}

type UsageTotals = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  noCacheTokens: number;
  outputTextTokens: number;
  outputReasoningTokens: number;
};

type SuiteStats = {
  name: string;
  completed: number;
  correct: number;
  totalTimeMs: number;
  totalCost: number;
  tokens: UsageTotals;
  expected: number[];
};

type Suite = {
  name: string;
  expected: number[];
  run: () => Promise<TrialResult>;
};

async function batchedSuite(
  baseDir: string,
  exampleName: string
): Promise<Suite> {
  const { examples, expected } = await loadExample(baseDir, exampleName);
  const prompt = await loadBatchedPrompt(baseDir, examples);
  return {
    name: "batched",
    expected,
    run: () => runTrial(prompt, z.array(z.number()), expected),
  };
}

async function granularSuite(
  baseDir: string,
  exampleName: string
): Promise<Suite> {
  const { examples, expected } = await loadExample(baseDir, exampleName);
  const templates = await loadGranularTemplates(baseDir, examples);
  return {
    name: "granular",
    expected,
    run: () => runGranularTrial({ ...templates, examples, expected }),
  };
}

async function loadExample(
  baseDir: string,
  exampleName: string
): Promise<{ examples: string; expected: number[] }> {
  const dir = path.resolve(baseDir, "examples", exampleName);
  const examplePath = path.resolve(dir, "example.ts");
  const expectedPath = path.resolve(dir, "expected.json");
  const examples = await fs.readFile(examplePath, "utf8");
  const expectedRaw = await fs.readFile(expectedPath, "utf8");
  const parsed = JSON.parse(expectedRaw);
  const expected = z.array(z.number()).parse(parsed);
  return { examples, expected };
}

async function loadBatchedPrompt(
  baseDir: string,
  examples: string
): Promise<string> {
  const template = await fs.readFile(
    path.resolve(baseDir, "prompts/batched.md"),
    "utf8"
  );
  return template.replace(/{{\s*examples\s*}}/g, examples.trim());
}

async function loadGranularTemplates(
  baseDir: string,
  examples: string
): Promise<{
  promptTemplate: string;
  promptTemplateRaw: string;
  contextTemplate: string;
  splitTemplate: string;
}> {
  const examplesTrim = examples.trim();

  const [promptTemplate, contextTemplate, splitTemplate] = await Promise.all([
    fs.readFile(path.resolve(baseDir, "prompts/granular-prompt.md"), "utf8"),
    fs.readFile(path.resolve(baseDir, "prompts/granular-context.md"), "utf8"),
    fs.readFile(path.resolve(baseDir, "prompts/granular-split.md"), "utf8"),
  ]);

  return {
    promptTemplate,
    promptTemplateRaw: promptTemplate,
    contextTemplate: contextTemplate.replace(
      /{{\s*examples\s*}}/g,
      examplesTrim
    ),
    splitTemplate: splitTemplate.replace(/{{\s*examples\s*}}/g, examplesTrim),
  };
}

function initSuiteStats(expected: number[]): SuiteStats {
  return {
    name: "",
    completed: 0,
    correct: 0,
    totalTimeMs: 0,
    totalCost: 0,
    tokens: emptyUsageTotals(),
    expected,
  };
}

const renderState = { lines: 0, initialized: false };

function renderProgress(statsArr: SuiteStats[]) {
  if (DEBUG) return;

  const lines = statsArr.map((s) => formatProgressLine(s.name, s));

  if (!INTERACTIVE) {
    lines.forEach((line) => console.log(line));
    return;
  }

  if (!renderState.initialized) {
    process.stdout.write(lines.join("\n") + "\n");
    renderState.lines = lines.length;
    renderState.initialized = true;
    return;
  }

  process.stdout.write(`\u001b[${renderState.lines}A`);
  for (const line of lines) {
    process.stdout.write("\u001b[2K");
    process.stdout.write(line);
    process.stdout.write("\n");
  }
  renderState.lines = lines.length;
}

function clearProgress() {
  if (DEBUG || !INTERACTIVE) return;
  if (renderState.lines === 0) return;
  process.stdout.write(`\u001b[${renderState.lines}A`);
  for (let i = 0; i < renderState.lines; i++) {
    process.stdout.write("\u001b[2K");
    if (i < renderState.lines - 1) process.stdout.write("\n");
  }
  renderState.lines = 0;
  renderState.initialized = false;
}

async function runSuite(
  suite: Suite,
  stats: SuiteStats,
  allStats: SuiteStats[]
): Promise<SuiteStats> {
  const queue = new PQueue({ concurrency: PARALLEL_REQUESTS });

  for (let i = 0; i < TIMES; i++) {
    const trialIndex = i + 1;
    queue.add(async () => {
      const trial = await suite.run();

      stats.completed += 1;
      stats.correct += trial.correct ? 1 : 0;
      stats.totalTimeMs += trial.durationMs;
      addUsageTotals(stats.tokens, trial.usageTotals);
      const trialCost = computeCost(trial.usageTotals);
      stats.totalCost += trialCost;

      if (DEBUG) {
        printDebugBlock(suite.name, trialIndex, trial, trialCost);
      } else {
        renderProgress(allStats);
      }
    });
  }

  await queue.onIdle();
  return stats;
}

type TrialResult = {
  correct: boolean;
  durationMs: number;
  usageTotals: UsageTotals;
  usageRaw?: Partial<LanguageModelUsage> | null;
  responseText: string;
  parsedResult?: unknown;
  debugData?: {
    context?: string;
    examples?: string[];
    requests?: string[];
    responses?: string[];
  };
};

async function runGranularTrial(cfg: {
  promptTemplate: string;
  promptTemplateRaw?: string;
  contextTemplate: string;
  splitTemplate: string;
  examples: string;
  expected: number[];
}): Promise<TrialResult> {
  let totalDuration = 0;
  const usageTotals = emptyUsageTotals();
  const subUsages: LanguageModelUsage[] = [];
  const requests: string[] = [];
  const responses: string[] = [];
  let responseAggregate = "";

  const promptForPromptVar = cfg.promptTemplateRaw ?? cfg.promptTemplate;
  const examplesTrim = cfg.examples.trim();
  const contextVal = "";

  try {
    const {
      value: examples,
      rawText: splitText,
      usage: usageB,
      duration: durB,
      prompt: splitPrompt,
    } = await callStructured(
      cfg.splitTemplate,
      {
        prompt: promptForPromptVar,
        context: contextVal,
        examples: examplesTrim,
      },
      z.array(z.string())
    );
    requests.push(splitPrompt);
    responses.push(splitText);
    totalDuration += durB;
    if (usageB) {
      addUsageTotals(usageTotals, usageToTotals(usageB));
      subUsages.push(usageB);
    }

    if (!examples.length) throw new Error("split parse failed");

    const exampleResults: (boolean | undefined)[] = new Array(examples.length);
    const invalid: number[] = [];
    const exampleQueue = new PQueue({ concurrency: PARALLEL_EXAMPLE_REQUESTS });

    for (let idx = 0; idx < examples.length; idx++) {
      exampleQueue.add(async () => {
        const example = examples[idx]!;
        const {
          value: isOk,
          rawText: exText,
          usage: usageC,
          duration: durC,
          prompt: valPrompt,
        } = await callStructured(
          cfg.promptTemplate,
          {
            context: contextVal,
            example,
          },
          z.boolean()
        );
        requests.push(valPrompt);
        responses.push(exText);
        totalDuration += durC;
        if (usageC) {
          addUsageTotals(usageTotals, usageToTotals(usageC));
          subUsages.push(usageC);
        }
        exampleResults[idx] = isOk;
        if (isOk === undefined || isOk === false) {
          invalid.push(idx + 1);
        }
      });
    }

    await exampleQueue.onIdle();

    const correct = deepEqual(invalid, cfg.expected);
    responseAggregate = JSON.stringify({
      context: contextVal,
      examples,
      results: exampleResults,
      invalid,
    });
    return {
      correct,
      durationMs: totalDuration,
      usageTotals,
      usageRaw: mergeUsage(subUsages),
      responseText: responseAggregate,
      parsedResult: invalid,
      debugData: { context: contextVal, examples, requests, responses },
    };
  } catch (error) {
    console.error(`[${MODEL_ID}] granular trial failed:`, error);
    return {
      correct: false,
      durationMs: totalDuration,
      usageTotals,
      usageRaw: mergeUsage(subUsages),
      responseText: responseAggregate,
      debugData: { requests, responses },
    };
  }
}

async function runTrial(
  prompt: string,
  schema: z.ZodTypeAny,
  expected: unknown
): Promise<TrialResult> {
  const usageTotals = emptyUsageTotals();
  let usageRaw: LanguageModelUsage | null = null;
  let responseText = "";
  let parsedResult: unknown;
  let durationMs = 0;

  const start = performance.now();
  try {
    const {
      value,
      rawText,
      usage,
      duration,
      prompt: rendered,
    } = await callStructured(prompt, {}, schema);
    durationMs += duration;
    responseText = rawText;
    parsedResult = value;
    if (usage) {
      usageRaw = usage;
      addUsageTotals(usageTotals, usageToTotals(usage));
    }

    const correct = deepEqual(value, expected);
    return {
      correct,
      durationMs,
      usageTotals,
      usageRaw,
      responseText,
      parsedResult: value,
      debugData: { requests: [rendered], responses: [rawText] },
    };
  } catch (error) {
    durationMs += performance.now() - start;
    console.error(`[${MODEL_ID}] request failed:`, error);
    return {
      correct: false,
      durationMs,
      usageTotals,
      usageRaw,
      responseText,
      parsedResult,
      debugData: { requests: [renderTemplate(prompt, {})] },
    };
  }
}

async function callStructured<T>(
  template: string,
  vars: Record<string, string>,
  schema: z.ZodType<T>
): Promise<{
  value: T;
  rawText: string;
  usage: LanguageModelUsage | null;
  duration: number;
  prompt: string;
}> {
  const prompt = renderTemplate(template, vars);
  const wrappedSchema =
    schema instanceof z.ZodObject ? schema : z.object({ value: schema });
  const start = performance.now();
  const result = await generateObject({
    model: MODEL_ID,
    schema: wrappedSchema,
    prompt,
    temperature: TEMPERATURE,
    topP: TOP_P,
    topK: TOP_K,
  });
  const duration = performance.now() - start;

  let usage: LanguageModelUsage | null = null;
  try {
    usage = (await (result as any).usage) as LanguageModelUsage;
  } catch {
    // ignore
  }
  if (!usage && (result as any).response?.usage !== undefined) {
    try {
      usage = (result as any).response.usage as LanguageModelUsage;
    } catch {
      // ignore
    }
  }

  const rawText =
    (result as any).text ||
    (result as any).response?.output_text?.[0]?.content?.[0]?.text ||
    JSON.stringify(result.object);
  const value = (result.object as any).value ?? (result.object as any);
  return { value: value as T, rawText, usage, duration, prompt };
}

function renderTemplate(
  template: string,
  vars: Record<string, string>
): string {
  let output = template;
  for (const [key, value] of Object.entries(vars)) {
    const re = new RegExp(`{{\\s*${key}\\s*}}`, "g");
    output = output.replace(re, value);
  }
  return output;
}

const GREEN = "\u001b[32m";
const DIM = "\u001b[2m";
const RESET = "\u001b[0m";

function printDebugBlock(
  suiteName: string,
  index: number,
  trial: TrialResult,
  trialCost: number
) {
  const tokensTotal =
    trial.usageTotals.totalTokens ||
    trial.usageTotals.inputTokens + trial.usageTotals.outputTokens;
  const header = `${GREEN}==== ${suiteName}#${index}: ${
    trial.correct ? "correct" : "wrong"
  } | time ${formatDuration(trial.durationMs)} | cost $${formatCost(
    trialCost
  )} | tokens ${tokensTotal}${RESET}`;
  console.log("---");
  console.log("");
  console.log(header);
  console.log("");

  if (trial.debugData?.requests?.length) {
    trial.debugData.requests.forEach((req, i) => {
      const label = `= request${
        trial.debugData?.requests?.length! > 1 ? ` #${i + 1}` : ""
      }:`;
      console.log(label);
      console.log(`${DIM}\`\`\``);
      console.log(req);
      console.log("```" + RESET);
      console.log("");

      const response = trial.debugData?.responses?.[i];
      if (response !== undefined) {
        const responseLabel = `= response${
          trial.debugData?.requests?.length! > 1 ? ` #${i + 1}` : ""
        }:`;
        console.log(responseLabel);
        console.log(`${DIM}\`\`\``);
        console.log(response);
        console.log("```" + RESET);
        console.log("");
      }
    });
  }

  if (suiteName === "granular" && trial.debugData) {
    if (trial.debugData.context !== undefined) {
      console.log("= context");
      console.log(`${DIM}\`\`\``);
      console.log(trial.debugData.context);
      console.log("```" + RESET);
      console.log("");
    }
    if (trial.debugData.examples !== undefined) {
      console.log("= split");
      console.log(`${DIM}\`\`\``);
      console.log(JSON.stringify(trial.debugData.examples, null, 2));
      console.log("```" + RESET);
      console.log("");
    }
  }

  console.log("= result");
  const renderedResult =
    trial.parsedResult !== undefined
      ? JSON.stringify(trial.parsedResult, null, 2)
      : trial.responseText || "null";
  console.log(`${DIM}\`\`\``);
  console.log(renderedResult || "null");
  console.log("```" + RESET);
  console.log("");
}

function formatProgressLine(name: string, stats: SuiteStats): string {
  const fraction = TIMES === 0 ? 0 : stats.completed / TIMES;
  const barFilled = Math.round(fraction * 10);
  const bar = `${"█".repeat(barFilled)}${"·".repeat(
    Math.max(0, 10 - barFilled)
  )}`;
  const pct = Math.round(fraction * 100);
  const accPct = stats.completed ? (stats.correct / stats.completed) * 100 : 0;
  const totalTokens =
    stats.tokens.totalTokens ||
    stats.tokens.inputTokens + stats.tokens.outputTokens;
  return `${name.padEnd(8)} ${bar} ${pct
    .toString()
    .padStart(3)}% (acc: ${accPct.toFixed(0)}%, ${stats.correct}/${
    stats.completed
  } | time ${formatDuration(stats.totalTimeMs)} | cost $${formatCost(
    stats.totalCost
  )} | tokens ${totalTokens})`;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms.toFixed(0)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatCost(cost: number): string {
  if (cost < 0.01) return cost.toFixed(4);
  if (cost < 1) return cost.toFixed(3);
  return cost.toFixed(2);
}

function formatPairDelta(a: number, b: number): string {
  if (!isFinite(a) || !isFinite(b)) return "n/a";
  if (a === 0 && b === 0) return "+-0%";
  const denom = (a + b) / 2;
  if (denom === 0) return "n/a";
  const delta = ((a - b) / denom) * 100;
  if (Math.abs(delta) < 0.5) return "+-0%";
  const sign = delta > 0 ? "+" : "";
  return `${sign}${delta.toFixed(0)}%`;
}

function summarizeStats(stats: SuiteStats): string {
  const accPct = stats.completed ? (stats.correct / stats.completed) * 100 : 0;
  const tokens = stats.tokens;
  const totalTokens =
    tokens.totalTokens || tokens.inputTokens + tokens.outputTokens;
  return [
    `${stats.name}: ${stats.correct}/${stats.completed} (${accPct.toFixed(
      0
    )}%)`,
    `time ${formatDuration(stats.totalTimeMs)}`,
    `cost $${formatCost(stats.totalCost)}`,
    `tokens in ${tokens.inputTokens}, out ${tokens.outputTokens}, cache r/w ${tokens.cacheReadTokens}/${tokens.cacheWriteTokens}, total ${totalTokens}`,
  ].join(" | ");
}

function printSummary(results: SuiteStats[]) {
  const totalCost = results.reduce((sum, s) => sum + s.totalCost, 0);

  if (results.length === 2) {
    const a = results[0]!;
    const b = results[1]!;
    const accA = a.completed ? a.correct / a.completed : 0;
    const accB = b.completed ? b.correct / b.completed : 0;
    const tokensA =
      a.tokens.totalTokens || a.tokens.inputTokens + a.tokens.outputTokens;
    const tokensB =
      b.tokens.totalTokens || b.tokens.inputTokens + b.tokens.outputTokens;

    const deltasA = {
      acc: formatPairDelta(accA, accB),
      time: formatPairDelta(a.totalTimeMs, b.totalTimeMs),
      cost: formatPairDelta(a.totalCost, b.totalCost),
      tokens: formatPairDelta(tokensA, tokensB),
    };
    const deltasB = {
      acc: formatPairDelta(accB, accA),
      time: formatPairDelta(b.totalTimeMs, a.totalTimeMs),
      cost: formatPairDelta(b.totalCost, a.totalCost),
      tokens: formatPairDelta(tokensB, tokensA),
    };

    console.log(formatSuiteBlock(a, deltasA));
    console.log("");
    console.log(formatSuiteBlock(b, deltasB));
  } else {
    console.log("Summary");
    results.forEach((stats) => console.log(`- ${summarizeStats(stats)}`));
  }

  console.log("");
  console.log(`total cost: $${formatCost(totalCost)}`);
}

function formatSuiteBlock(
  stats: SuiteStats,
  deltas: { acc: string; time: string; cost: string; tokens: string }
): string {
  const accPct = stats.completed ? (stats.correct / stats.completed) * 100 : 0;
  const tokens = stats.tokens;
  const totalTokens =
    tokens.totalTokens || tokens.inputTokens + tokens.outputTokens;
  const perTime = stats.completed
    ? `${formatDuration(stats.totalTimeMs / stats.completed)}/ex`
    : "n/a";
  const perCost = stats.completed
    ? `$${formatCost(stats.totalCost / stats.completed)}/ex`
    : "n/a";
  const perTokens = stats.completed
    ? `${(totalTokens / stats.completed).toFixed(1)}/ex`
    : "n/a";

  return [
    `${stats.name}:`,
    `  acc: ${stats.correct}/${stats.completed} (${accPct.toFixed(0)}%) | ${
      deltas.acc
    }`,
    `  time: ${formatDuration(stats.totalTimeMs)} | ${perTime} | ${
      deltas.time
    }`,
    `  cost: $${formatCost(stats.totalCost)} | ${perCost} | ${deltas.cost}`,
    `  tokens: in ${tokens.inputTokens}, out ${tokens.outputTokens}, cache r/w ${tokens.cacheReadTokens}/${tokens.cacheWriteTokens}, total ${totalTokens} | ${perTokens} | ${deltas.tokens}`,
  ].join("\n");
}

function mergeUsage(
  usages: (Partial<LanguageModelUsage> | null | undefined)[]
): Partial<LanguageModelUsage> | null {
  const agg: Partial<LanguageModelUsage> = {};
  for (const u of usages) {
    if (!u) continue;
    agg.inputTokens = (agg.inputTokens ?? 0) + (u.inputTokens ?? 0);
    agg.outputTokens = (agg.outputTokens ?? 0) + (u.outputTokens ?? 0);
    agg.totalTokens = (agg.totalTokens ?? 0) + (u.totalTokens ?? 0);

    agg.inputTokenDetails = {
      cacheReadTokens:
        (agg.inputTokenDetails?.cacheReadTokens ?? 0) +
        (u.inputTokenDetails?.cacheReadTokens ?? 0),
      cacheWriteTokens:
        (agg.inputTokenDetails?.cacheWriteTokens ?? 0) +
        (u.inputTokenDetails?.cacheWriteTokens ?? 0),
      noCacheTokens:
        (agg.inputTokenDetails?.noCacheTokens ?? 0) +
        (u.inputTokenDetails?.noCacheTokens ?? 0),
    };

    agg.outputTokenDetails = {
      textTokens:
        (agg.outputTokenDetails?.textTokens ?? 0) +
        (u.outputTokenDetails?.textTokens ?? 0),
      reasoningTokens:
        (agg.outputTokenDetails?.reasoningTokens ?? 0) +
        (u.outputTokenDetails?.reasoningTokens ?? 0),
    };
  }
  return usages.length ? agg : null;
}

function usageToTotals(usage?: LanguageModelUsage | null): UsageTotals {
  if (!usage) return emptyUsageTotals();

  const cacheReadTokens = usage.inputTokenDetails?.cacheReadTokens ?? 0;
  const cacheWriteTokens = usage.inputTokenDetails?.cacheWriteTokens ?? 0;
  const noCacheTokens = usage.inputTokenDetails?.noCacheTokens ?? 0;
  const outputTextTokens = usage.outputTokenDetails?.textTokens ?? 0;
  const outputReasoningTokens = usage.outputTokenDetails?.reasoningTokens ?? 0;

  const inputTokens =
    usage.inputTokens ?? cacheReadTokens + cacheWriteTokens + noCacheTokens;

  let outputTokens = usage.outputTokens;
  if (outputTokens === undefined) {
    const detailedOutput = outputTextTokens + outputReasoningTokens;
    if (detailedOutput > 0) {
      outputTokens = detailedOutput;
    } else if (usage.totalTokens !== undefined) {
      outputTokens = Math.max(usage.totalTokens - inputTokens, 0);
    } else {
      outputTokens = 0;
    }
  }

  const totalTokens = usage.totalTokens ?? inputTokens + outputTokens;

  return {
    inputTokens,
    outputTokens,
    totalTokens,
    cacheReadTokens,
    cacheWriteTokens,
    noCacheTokens,
    outputTextTokens,
    outputReasoningTokens,
  };
}

function computeCost(totals: UsageTotals): number {
  const nonCachedInput =
    totals.noCacheTokens ||
    Math.max(
      totals.inputTokens - totals.cacheReadTokens - totals.cacheWriteTokens,
      0
    );
  const inputCost = nonCachedInput * PRICE_PER_TOKEN.input;
  const cacheReadCost = totals.cacheReadTokens * PRICE_PER_TOKEN.cacheRead;
  const cacheWriteCost = totals.cacheWriteTokens * PRICE_PER_TOKEN.cacheWrite;
  const outputCost = totals.outputTokens * PRICE_PER_TOKEN.output;
  return inputCost + cacheReadCost + cacheWriteCost + outputCost;
}

function addUsageTotals(base: UsageTotals, addition: UsageTotals) {
  base.inputTokens += addition.inputTokens;
  base.outputTokens += addition.outputTokens;
  base.totalTokens += addition.totalTokens;
  base.cacheReadTokens += addition.cacheReadTokens;
  base.cacheWriteTokens += addition.cacheWriteTokens;
  base.noCacheTokens += addition.noCacheTokens;
  base.outputTextTokens += addition.outputTextTokens;
  base.outputReasoningTokens += addition.outputReasoningTokens;
}

function emptyUsageTotals(): UsageTotals {
  return {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    noCacheTokens: 0,
    outputTextTokens: 0,
    outputReasoningTokens: 0,
  };
}

//#region CLI

function getFlagValue(flag: string, fallback: string): string {
  const idx = argv.lastIndexOf(flag);
  if (idx !== -1 && idx + 1 < argv.length) return argv[idx + 1] || fallback;
  return fallback;
}

function parseParallelFlag(raw: string): { suite: number; granular: number } {
  const parts = raw
    .split(",")
    .map((p) => Number(p))
    .filter((n) => !isNaN(n));
  const suite = parts[0] || 10;
  const granular = parts[1] || suite;
  return { suite, granular };
}

//#endregion

//#region Utils

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

//#endregion

//#region Main

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

//#endregion
