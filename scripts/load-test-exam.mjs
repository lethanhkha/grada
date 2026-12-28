#!/usr/bin/env node
// Load test for TC-42: concurrent exam sessions with autosave.
// Pure Node.js 22+ (native fetch), zero dependencies.
//
// Flow per virtual user:
//   POST /api/v1/public/exams/<shareCode>/start        -> { attemptId } + Set-Cookie
//   GET  /api/v1/attempts/<attemptId>/exam             -> { questions: [...] }
//   PUT  /api/v1/attempts/<attemptId>/answers/<qid>    (autosave round, xN)
//   POST /api/v1/attempts/<attemptId>/submit           -> result

const DEFAULTS = {
  url: "http://127.0.0.1:3000",
  concurrency: 100,
  autosaveRounds: 2,
  ipPrefix: "10.99.0.",
};

const STEP_ORDER = ["start", "getExam", "autosave", "submit", "overall"];

function usage() {
  return [
    "Usage: node scripts/load-test-exam.mjs --share-code <code> [options]",
    "",
    "Options:",
    "  --url <baseUrl>          Base URL (default: http://127.0.0.1:3000)",
    "  --share-code <code>      Public exam share code (required)",
    "  --concurrency <n>        Concurrent virtual users (default: 100)",
    "  --autosave-rounds <n>    Autosave PUTs per virtual user (default: 2)",
    "  --ip-prefix <prefix>     X-Forwarded-For prefix (default: 10.99.0.)",
    "  --help                   Show this help",
    "",
    "Example:",
    "  node scripts/load-test-exam.mjs --share-code ABC123 --concurrency 100",
  ].join("\n");
}

function failUsage(message) {
  if (message) console.error(`Error: ${message}\n`);
  console.error(usage());
  process.exit(1);
}

function parseArgs(argv) {
  const opts = { ...DEFAULTS, shareCode: "" };
  const valueFlags = new Map([
    ["--url", "url"],
    ["--share-code", "shareCode"],
    ["--concurrency", "concurrency"],
    ["--autosave-rounds", "autosaveRounds"],
    ["--ip-prefix", "ipPrefix"],
  ]);

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      console.log(usage());
      process.exit(0);
    }

    let flag = arg;
    let value;
    const eq = arg.indexOf("=");
    if (arg.startsWith("--") && eq !== -1) {
      flag = arg.slice(0, eq);
      value = arg.slice(eq + 1);
    }

    if (!valueFlags.has(flag)) failUsage(`Unknown argument: ${arg}`);

    if (value === undefined) {
      value = argv[++i];
      if (value === undefined || value.startsWith("--")) {
        failUsage(`Missing value for ${flag}`);
      }
    }

    opts[valueFlags.get(flag)] = value;
  }

  if (!opts.shareCode) failUsage("--share-code is required.");

  const concurrency = Number(opts.concurrency);
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    failUsage("--concurrency must be a positive integer.");
  }
  opts.concurrency = concurrency;

  const autosaveRounds = Number(opts.autosaveRounds);
  if (!Number.isInteger(autosaveRounds) || autosaveRounds < 0) {
    failUsage("--autosave-rounds must be a non-negative integer.");
  }
  opts.autosaveRounds = autosaveRounds;

  opts.url = String(opts.url).replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(opts.url)) {
    failUsage("--url must start with http:// or https://.");
  }
  if (!opts.ipPrefix) failUsage("--ip-prefix must not be empty.");

  return opts;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function extractCookies(headers) {
  let parts = [];
  if (typeof headers.getSetCookie === "function") {
    parts = headers.getSetCookie();
  } else {
    const raw = headers.get("set-cookie");
    if (raw) {
      // Split combined Set-Cookie header on commas that start a new cookie pair.
      parts = raw.split(/,(?=\s*[A-Za-z0-9!#$%&'*+\-.^_`|~]+=)/);
    }
  }

  const pairs = [];
  for (const part of parts) {
    const first = String(part).split(";")[0]?.trim();
    if (first && first.includes("=")) pairs.push(first);
  }
  return pairs.join("; ");
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return sorted[idx];
}

function summarize(latencies) {
  const sorted = [...latencies].sort((a, b) => a - b);
  return {
    p50: percentile(sorted, 50),
    p95: percentile(sorted, 95),
    p99: percentile(sorted, 99),
  };
}

function describeError(err) {
  return err instanceof Error ? err.message : String(err);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const baseUrl = opts.url;
  const shareCode = opts.shareCode;

  const stats = Object.fromEntries(
    STEP_ORDER.map((step) => [step, { latencies: [], errors: 0 }])
  );

  async function runVirtualUser(index) {
    const ip = `${opts.ipPrefix}${index + 1}`;
    const userLabel = `LoadTest User ${index + 1}`;
    let cookie = "";
    const overallStart = performance.now();

    async function request(step, method, path, body) {
      const headers = { "X-Forwarded-For": ip };
      if (cookie) headers.Cookie = cookie;
      if (method === "POST" || method === "PUT") {
        headers.Origin = baseUrl;
        headers["Content-Type"] = "application/json";
      }

      const started = performance.now();
      let res;
      try {
        res = await fetch(`${baseUrl}${path}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(15000),
        });
      } catch (err) {
        throw new Error(`${step}: ${method} ${path} failed (${describeError(err)})`);
      }

      const text = await res.text().catch(() => "");
      const elapsed = performance.now() - started;

      if (!res.ok) {
        throw new Error(
          `${step}: ${method} ${path} -> HTTP ${res.status} ${text.slice(0, 200)}`
        );
      }

      let data = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          throw new Error(`${step}: invalid JSON response from ${method} ${path}`);
        }
      }

      stats[step].latencies.push(elapsed);
      return { res, data };
    }

    function failStage(stage, err) {
      stats[stage].errors++;
      stats.overall.errors++;
      return { ok: false, stage, error: describeError(err) };
    }

    // 1. Start attempt
    let attemptId;
    try {
      const { res, data } = await request(
        "start",
        "POST",
        `/api/v1/public/exams/${encodeURIComponent(shareCode)}/start`,
        { guestName: userLabel, acceptedLegal: true }
      );
      cookie = extractCookies(res.headers);
      attemptId = data?.attemptId;
      if (typeof attemptId !== "string" || !attemptId) {
        throw new Error("start: response missing attemptId");
      }
    } catch (err) {
      return failStage("start", err);
    }

    // 2. Fetch exam
    let questions;
    try {
      const { data } = await request(
        "getExam",
        "GET",
        `/api/v1/attempts/${encodeURIComponent(attemptId)}/exam`
      );
      questions = data?.questions;
      if (!Array.isArray(questions)) {
        throw new Error("getExam: response missing questions array");
      }
    } catch (err) {
      return failStage("getExam", err);
    }

    // 3. Autosave rounds
    if (opts.autosaveRounds > 0 && questions.length > 0) {
      try {
        for (let round = 0; round < opts.autosaveRounds; round++) {
          if (round > 0) await sleep(50 + Math.random() * 250);

          const question = questions[round % questions.length];
          const questionId = question?.revisionQuestionId ?? question?.id;
          if (typeof questionId !== "string" || !questionId) {
            throw new Error("autosave: question missing id/revisionQuestionId");
          }

          const choices = Array.isArray(question.choices) ? question.choices : [];
          const isEssay = question.type === "ESSAY" || choices.length === 0;
          let payload;
          if (isEssay) {
            payload = { essayText: "Load test answer" };
          } else {
            const choiceId = choices[0]?.id;
            if (typeof choiceId !== "string" || !choiceId) {
              throw new Error("autosave: choice question missing choices[0].id");
            }
            payload = { selectedChoiceIds: [choiceId] };
          }

          await request(
            "autosave",
            "PUT",
            `/api/v1/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(questionId)}`,
            payload
          );
        }
      } catch (err) {
        return failStage("autosave", err);
      }
    }

    // 4. Submit
    try {
      await request(
        "submit",
        "POST",
        `/api/v1/attempts/${encodeURIComponent(attemptId)}/submit`,
        {}
      );
    } catch (err) {
      return failStage("submit", err);
    }

    stats.overall.latencies.push(performance.now() - overallStart);
    return { ok: true };
  }

  console.log(`Grada load test (TC-42)`);
  console.log(`  URL:            ${baseUrl}`);
  console.log(`  Share code:     ${shareCode}`);
  console.log(`  Concurrency:    ${opts.concurrency}`);
  console.log(`  Autosave round: ${opts.autosaveRounds}`);
  console.log(`  IP prefix:      ${opts.ipPrefix}`);
  console.log("");

  const startedAt = performance.now();
  const results = await Promise.all(
    Array.from({ length: opts.concurrency }, (_, i) => runVirtualUser(i))
  );
  const wallMs = performance.now() - startedAt;

  const failures = results.filter((r) => !r.ok);
  const submitted = results.length - failures.length;
  const totalErrors = STEP_ORDER.filter((s) => s !== "overall").reduce(
    (sum, step) => sum + stats[step].errors,
    0
  );

  const header = [
    "Step".padEnd(10),
    "Count".padStart(6),
    "Errors".padStart(7),
    "p50(ms)".padStart(9),
    "p95(ms)".padStart(9),
    "p99(ms)".padStart(9),
  ].join(" ");

  const divider = "-".repeat(header.length);

  const fmtRow = (label, count, errors, latencies) => {
    const { p50, p95, p99 } = summarize(latencies);
    return [
      String(label).padEnd(10),
      String(count).padStart(6),
      String(errors).padStart(7),
      p50.toFixed(1).padStart(9),
      p95.toFixed(1).padStart(9),
      p99.toFixed(1).padStart(9),
    ].join(" ");
  };

  console.log("Results");
  console.log(divider);
  console.log(header);
  console.log(divider);

  for (const step of STEP_ORDER) {
    const s = stats[step];
    console.log(fmtRow(step, s.latencies.length, s.errors, s.latencies));
  }

  console.log(divider);
  console.log(`Submitted: ${submitted}/${opts.concurrency}`);
  console.log(`Errors:    ${totalErrors} (failed users: ${failures.length})`);
  console.log(`Wall time: ${(wallMs / 1000).toFixed(2)} s`);

  if (failures.length > 0) {
    console.log("");
    console.log("Sample errors:");
    for (const failure of failures.slice(0, 3)) {
      console.log(`  [${failure.stage}] ${failure.error}`);
    }
    if (failures.length > 3) {
      console.log(`  ... and ${failures.length - 3} more`);
    }
  }

  const overallP95 = summarize(stats.overall.latencies).p95;
  const passed = totalErrors === 0 && failures.length === 0 && overallP95 < 500;

  console.log("");
  console.log(
    `Overall p95: ${overallP95.toFixed(1)} ms (threshold: < 500 ms) -> ${passed ? "PASS" : "FAIL"}`
  );

  process.exitCode = passed ? 0 : 1;
}

main().catch((err) => {
  console.error(`Fatal: ${describeError(err)}`);
  process.exitCode = 1;
});
