// Checks the four n8n workflow files in n8n/workflows: every Code box parses and does the right thing on sample data, no secret is written into a file, the KYC reminder ships switched OFF.
// Every line must say "ok"; the exit code is 1 otherwise. verifyInvariants.mjs runs this file.
const fs = require("fs");
const path = require("path");
const DIR = path.join(__dirname, "..", "..", "n8n", "workflows");
const load = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
const run = (wfFile, nodeName, env) => {
  const node = load(wfFile).nodes.find((n) => n.name === nodeName);
  const fn = new Function("$input", "$", "$getWorkflowStaticData", "Date", node.parameters.jsCode.replace(/^/, "") .replace(/^(?!$)/, "") && ("return (() => {" + node.parameters.jsCode + "\n})();"));
  return fn(env.$input, env.$, env.sd || (() => ({})), Date);
};
let bad = 0; const t = (n, ok) => { console.log((ok ? "ok   " : "FAIL ") + n); if (!ok) bad++; };
// parse all code nodes
for (const f of fs.readdirSync(DIR)) for (const n of load(f).nodes.filter((x) => x.type.endsWith(".code"))) { try { new Function("$input", "$", "$getWorkflowStaticData", "return (() => {" + n.parameters.jsCode + "\n})();"); t("parses: " + f + " / " + n.name, true); } catch (e) { t("parses: " + f + " / " + n.name + " " + e.message, false); } }
const inp = (o) => ({ first: () => ({ json: o }), all: () => (Array.isArray(o) ? o.map((j) => ({ json: j })) : [{ json: o }]) });
// 1 summary
const sum = { ok: true, day: "20261222", drivers: { total: 534, kycComplete: 300, kycPending: 5, kycIncomplete: 120, inactive14d: 209, offDutyApproved: 43, transporters: 22, blocked: 3 }, customers: { total: 90, neverBooked: 80, booked: 10, inactive30d: 2 }, bookings: { last24h: 4, byStatus: { Completed: 1 }, waitingForFirstFare: 1 }, whatsapp: { today: { sent: 2, otp: 30, skipped: 0 } }, scan: { newestRun: { status: "pass", ageHours: 1.2, summary: "all good" } } };
const r1 = run("01-owner-daily-summary.json", "Write the message", { $input: inp(sum) });
t("daily summary text has the numbers and the date", /22\/12\/2026/.test(r1[0].json.text) && /DRIVERS 534/.test(r1[0].json.text) && /never booked 80/.test(r1[0].json.text) && /pass, 1.2 h ago/.test(r1[0].json.text));
t("daily summary: feed failure still produces a message", /did not answer/.test(run("01-owner-daily-summary.json", "Write the message", { $input: inp({ ok: false }) })[0].json.text));
// 2 watchdog
const mk = (tp, a, w) => ({ $input: inp({}), $: (n) => ({ first: () => ({ json: n === "Feed: third parties" ? tp : n === "Check: app site" ? a : w }) }) });
const good = { ok: true, scan: { newestRun: { status: "pass", ageHours: 0.5, summary: "x" }, infraFindings: [], criticalFindings: [] }, whatsapp: { today: { skipped: 0 } } };
let sd = {}; const getsd = () => sd;
t("watchdog: all fine and nothing before = no message", run("02-third-party-watchdog.json", "Find problems", { ...mk(good, { statusCode: 200 }, { statusCode: 200 }), sd: getsd }).length === 0);
const down = run("02-third-party-watchdog.json", "Find problems", { ...mk(good, { statusCode: 200 }, { statusCode: 503 }), sd: getsd });
t("watchdog: website down = one PROBLEM message", down.length === 1 && /PROBLEM/.test(down[0].json.text) && /503/.test(down[0].json.text));
t("watchdog: same problem again = silent (no repeat every 30 min)", run("02-third-party-watchdog.json", "Find problems", { ...mk(good, { statusCode: 200 }, { statusCode: 503 }), sd: getsd }).length === 0);
const back = run("02-third-party-watchdog.json", "Find problems", { ...mk(good, { statusCode: 200 }, { statusCode: 200 }), sd: getsd });
t("watchdog: recovered = one 'all clear'", back.length === 1 && /All clear/.test(back[0].json.text));
sd = {};
const scanBad = run("02-third-party-watchdog.json", "Find problems", { ...mk({ ...good, scan: { newestRun: { status: "fail", ageHours: 5, summary: "ring broke" }, infraFindings: [{ title: "Production URL unreachable" }], criticalFindings: [{ title: "bad ring" }] }, whatsapp: { today: { skipped: 4 } } }, { statusCode: 200 }, { statusCode: 200 }), sd: getsd });
t("watchdog: failed + stale scan, infra, critical and WhatsApp-limit all listed", /FAILED/.test(scanBad[0].json.text) && /silent for 5 h/.test(scanBad[0].json.text) && /Production URL/.test(scanBad[0].json.text) && /bad ring/.test(scanBad[0].json.text) && /4 message/.test(scanBad[0].json.text));
sd = {};
t("watchdog: feed refused = says so", /did not answer/.test(run("02-third-party-watchdog.json", "Find problems", { ...mk({ error: { message: "x" } }, { statusCode: 200 }, { statusCode: 200 }), sd: getsd })[0].json.text));
// 3 waiting loads
sd = {}; const wl = { ok: true, count: 2, minutes: 10, list: [{ id: "abcdefghijk", ageMin: 25, categoryKg: 700, advance: false, roundTrip: false }, { id: "zyxwvutsrq", ageMin: 12, categoryKg: null, advance: true, roundTrip: true }] };
const w1 = run("03-loads-with-no-fare-alert.json", "New waiting loads only", { $input: inp(wl), sd: getsd });
t("waiting loads: first sight = one message listing both", w1.length === 1 && /2 load/.test(w1[0].json.text) && /700 kg/.test(w1[0].json.text) && /Advance, Round trip/.test(w1[0].json.text));
t("waiting loads: the same loads are not told again", run("03-loads-with-no-fare-alert.json", "New waiting loads only", { $input: inp(wl), sd: getsd }).length === 0);
t("waiting loads: a new one is told alone", run("03-loads-with-no-fare-alert.json", "New waiting loads only", { $input: inp({ ...wl, count: 3, list: [...wl.list, { id: "newone123456", ageMin: 11, categoryKg: 1200 }] }), sd: getsd })[0].json.text.startsWith("1 load"));
t("waiting loads: nothing waiting = silent", run("03-loads-with-no-fare-alert.json", "New waiting loads only", { $input: inp({ ok: true, count: 0, list: [] }), sd: getsd }).length === 0);
// 4 KYC reminder
const modeNode = "Mode (EDIT THIS)";
t("KYC: the file ships with MODE OFF = it stops, nothing is sent", run("04-driver-kyc-reminder-aisensy.json", modeNode, { $input: inp({}) }).length === 0);
const recEnv = (mode, test, people) => ({ $input: inp({ people }), $: (n) => ({ first: () => ({ json: { mode, testNumber: test } }) }) });
const people = [{ mobile: "9100000010", name: "Ravi Kumar" }, { mobile: "9100000014", name: "" }];
t("KYC: LIVE hands on the feed's people", run("04-driver-kyc-reminder-aisensy.json", "Recipients", recEnv("LIVE", "", people)).length === 2);
const tr = run("04-driver-kyc-reminder-aisensy.json", "Recipients", recEnv("TEST", "9876543210", people));
t("KYC: TEST sends only to the test number", tr.length === 1 && tr[0].json.mobile === "9876543210");
t("KYC: TEST with a missing / bad test number sends nothing", run("04-driver-kyc-reminder-aisensy.json", "Recipients", recEnv("TEST", "", people)).length === 0 && run("04-driver-kyc-reminder-aisensy.json", "Recipients", recEnv("TEST", "12345", people)).length === 0);
const cEnv = (mode, rec, res) => ({ $input: inp(res), $: (n) => ({ first: () => ({ json: { mode } }), all: () => rec.map((j) => ({ json: j })) }) });
const rec2 = [{ mobile: "9100000010" }, { mobile: "9100000014" }, { mobile: "9100000015" }, { mobile: "9100000016" }];
const col = run("04-driver-kyc-reminder-aisensy.json", "Collect results", cEnv("LIVE", rec2, [{ statusCode: 200, body: '{"success":"true"}' }, { statusCode: 401, body: "bad key" }, { statusCode: 200, body: '{"success":false,"message":"template not live"}' }, { error: { message: "timeout" } }]));
t("KYC: success counted, 401 / refused-in-200 / network error counted as failed", col[0].json.ok.join() === "9100000010" && col[0].json.failed.length === 3);
t("KYC: LIVE marks only the ones that went through", run("04-driver-kyc-reminder-aisensy.json", "Mark gate (LIVE only)", { $input: inp(col[0].json) })[0].json.mobiles.join() === "9100000010");
t("KYC: a TEST run is never marked", run("04-driver-kyc-reminder-aisensy.json", "Mark gate (LIVE only)", { $input: inp({ mode: "TEST", ok: ["9876543210"], failed: [] }) }).length === 0);
t("KYC: the report says TEST / sent / failed", /TEST/.test(run("04-driver-kyc-reminder-aisensy.json", "Report", { $input: inp({ mode: "TEST", ok: ["1"], failed: [] }) })[0].json.text));
// no secrets anywhere
const all = fs.readdirSync(DIR).map((f) => fs.readFileSync(path.join(DIR, f), "utf8")).join("\n");
t("no API key / token written into any workflow file", !/apiKey\s*:\s*['"][A-Za-z0-9]{12,}/.test(all) && !/[0-9]{9}:[A-Za-z0-9_-]{30,}/.test(all));
if (bad) process.exit(1);
