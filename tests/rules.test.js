"use strict";
// Offline only: generated rule text and synthetic URL fixtures, no business modules.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { createRequire } = require("node:module");
const { collect, generatedFiles } = require("../scripts/generate-rules");
const { parseRules, covered, widgetDomains, checkRules } = require("../scripts/check-rules");

const results = [];
function test(name, run) {
  try {
    run();
    results.push({ name, passed: true });
  } catch (error) {
    results.push({ name, passed: false, error: error.stack });
  }
}
const formats = {
  "fw-modules.qx.list": "qx",
  "fw-modules.surge.list": "surge",
  "fw-modules.clash.yaml": "clash",
};
const generated = generatedFiles();
function fixture(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fw-rules-"));
  try {
    fs.mkdirSync(path.join(dir, "rules"));
    fs.mkdirSync(path.join(dir, "widgets"));
    for (const [file, text] of Object.entries(generated)) fs.writeFileSync(path.join(dir, "rules", file), text);
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test("102 ordered conditions: 97 suffixes, five unchanged keywords, twelve groups", () => {
  const entries = [...collect().values()];
  assert.equal(entries.length, 102);
  assert.equal(new Set(entries.map(entry => entry.group)).size, 12);
  assert.equal(entries.filter(entry => !entry.keyword).length, 97);
  assert.deepEqual(entries.filter(entry => entry.keyword).map(entry => entry.suffix), [
    "mfpt8g.com", "hkq57tt.com", "2u7qzt7.com", "s7n7ue8.com", "upmf83.com",
  ]);
  const expected = entries.map(entry => ({ kind: entry.keyword ? "host-keyword" : "host-suffix", value: entry.suffix }));
  for (const [file, format] of Object.entries(formats)) assert.deepEqual(parseRules(generated[file], format), expected);
});

test("QX notes are standalone comments and every data line has exactly two fields", () => {
  const text = generated["fw-modules.qx.list"];
  assert.match(text, /# 欢爱视频主站与 API\nhost-suffix, hokszt\.com\n/);
  const lines = text.split("\n").filter(line => line && !line.startsWith("#"));
  assert.equal(lines.length, 102);
  for (const line of lines) {
    assert.equal(line.split(",").length, 2);
    assert.doesNotMatch(line, /[;#]/);
  }
});

test("all three repository artifacts are exact deterministic generator output", () => {
  assert.deepEqual(generatedFiles(), generated);
  for (const [file, text] of Object.entries(generated)) {
    assert.equal(fs.readFileSync(path.join(__dirname, "..", "rules", file), "utf8"), text, file);
  }
  assert.deepEqual(checkRules(), { artifacts: 3, rules: 102, suffix: 97, keyword: 5, staticDomains: widgetDomains().size });
});

test("suffix boundary and historical keyword matching stay unchanged", () => {
  const list = parseRules("host-suffix, example.net\nhost-keyword, mfpt8g.com\n", "qx");
  assert.equal(covered("example.net", list), true);
  assert.equal(covered("sub.example.net", list), true);
  assert.equal(covered("notexample.net", list), false);
  assert.equal(covered("mfpt8g.com.example.org", list), true);
});

const invalid = [
  ["qx semicolon tail regression", "qx", "host-suffix, example.net ; note"],
  ["qx third policy column", "qx", "host-suffix, example.net, Emby"],
  ["qx fourth column", "qx", "host-suffix, example.net, Emby, invalid"],
  ["qx empty extra column", "qx", "host-suffix, example.net,"],
  ["qx inline hash comment", "qx", "host-suffix, example.net # note"],
  ["qx unknown type", "qx", "host-sufix, example.net"],
  ["qx malformed domain", "qx", "host-suffix, example.net/path"],
  ["qx stray garbage", "qx", "host-suffix, example.net\ngarbage"],
  ["qx duplicate entry", "qx", "host-suffix, example.net\nhost-suffix, example.net"],
  ["qx comment-only file", "qx", "# no rules\n"],
  ["surge third column", "surge", "DOMAIN-SUFFIX,example.net,Emby"],
  ["surge semicolon tail", "surge", "DOMAIN-SUFFIX,example.net;note"],
  ["surge unknown type", "surge", "DOMAIN-SUFIX,example.net"],
  ["surge damaged file", "surge", "this file is broken"],
  ["surge invalid label", "surge", "DOMAIN-SUFFIX,-invalid.net"],
  ["clash domain-provider wildcard regression", "clash", "payload:\n  - '+.example.net'"],
  ["clash bare domain", "clash", "payload:\n  - example.net"],
  ["clash third column", "clash", "payload:\n  - DOMAIN-SUFFIX,example.net,Emby"],
  ["clash missing payload", "clash", "  - DOMAIN-SUFFIX,example.net"],
  ["clash duplicate payload", "clash", "payload:\npayload:\n  - DOMAIN-SUFFIX,example.net"],
  ["clash empty payload", "clash", "payload:\n"],
  ["clash incorrect indentation", "clash", "payload:\n- DOMAIN-SUFFIX,example.net"],
  ["clash trailing metadata", "clash", "payload:\n  - DOMAIN-SUFFIX,example.net\nbehavior: domain"],
  ["clash inline note", "clash", "payload:\n  - DOMAIN-SUFFIX,example.net # note"],
  ["clash duplicate entry", "clash", "payload:\n  - DOMAIN-SUFFIX,example.net\n  - DOMAIN-SUFFIX,example.net"],
];
for (const [name, format, text] of invalid) {
  test(`reject ${name}`, () => assert.throws(() => parseRules(text, format), Error));
}

for (const [file, format] of Object.entries(formats)) {
  test(`reject syntactically valid stale ${format} artifact`, () => fixture(dir => {
    fs.appendFileSync(path.join(dir, "rules", file), "# stale generated comment\n");
    assert.throws(() => checkRules(dir), /生成物不同步/);
  }));
  test(`reject missing ${format} artifact`, () => fixture(dir => {
    fs.unlinkSync(path.join(dir, "rules", file));
    assert.throws(() => checkRules(dir), /ENOENT/);
  }));
}

test("reject reordered but syntactically valid conditions", () => fixture(dir => {
  const file = path.join(dir, "rules", "fw-modules.surge.list");
  const lines = generated["fw-modules.surge.list"].split("\n");
  const indices = lines.map((line, i) => line.startsWith("DOMAIN-") ? i : -1).filter(i => i >= 0);
  [lines[indices[0]], lines[indices[1]]] = [lines[indices[1]], lines[indices[0]]];
  fs.writeFileSync(file, lines.join("\n"));
  assert.throws(() => checkRules(dir), /生成物不同步/);
}));

test("reject uncovered synthetic widget URL without executing source", () => fixture(dir => {
  fs.writeFileSync(path.join(dir, "widgets", "sample.js"), 'throw new Error("never execute"); const url = "https://uncovered.example.net/path";');
  assert.throws(() => checkRules(dir), /uncovered\.example\.net/);
}));

test("static scanner boundaries are explicit: top-level widgets only, existing ignores", () => fixture(dir => {
  fs.writeFileSync(path.join(dir, "widgets", "sample.js"), 'const url = "https://sub.example.net/a"; const library = "https://github.com/test";');
  fs.writeFileSync(path.join(dir, "widgets", "fw-probe.js"), '"https://probe.example.org"');
  fs.writeFileSync(path.join(dir, "widgets", "control.js"), '"https://control.example.org"');
  fs.mkdirSync(path.join(dir, "src"));
  fs.writeFileSync(path.join(dir, "src", "sample.js"), '"https://source.example.org"');
  fs.mkdirSync(path.join(dir, "rex"));
  fs.writeFileSync(path.join(dir, "rex", "sample.js"), '"https://rex.example.org"');
  fs.mkdirSync(path.join(dir, "widgets", "nested"));
  fs.writeFileSync(path.join(dir, "widgets", "nested", "sample.js"), '"https://nested.example.org"');
  assert.deepEqual([...widgetDomains(dir).keys()], ["sub.example.net"]);
}));

test("checker CLI entry sets failure exit code for format/stale fixtures", () => fixture(dir => {
  fs.mkdirSync(path.join(dir, "scripts"));
  for (const file of ["generate-rules.js", "check-rules.js"]) {
    fs.copyFileSync(path.join(__dirname, "..", "scripts", file), path.join(dir, "scripts", file));
  }
  const invoke = () => {
    const entry = path.join(dir, "scripts", "check-rules.js");
    const module = { exports: {} };
    const localRequire = createRequire(entry);
    const require = id => localRequire(id);
    require.main = module;
    const process = {};
    vm.runInNewContext(fs.readFileSync(entry, "utf8"), {
      require, module, process, __dirname: path.dirname(entry),
      console: { log() {}, error() {} },
    }, { filename: entry, timeout: 10000 });
    return process.exitCode || 0;
  };
  assert.equal(invoke(), 0);
  fs.appendFileSync(path.join(dir, "rules", "fw-modules.qx.list"), "host-suffix, example.net, Emby\n");
  assert.equal(invoke(), 1);
  fs.writeFileSync(path.join(dir, "rules", "fw-modules.qx.list"), generated["fw-modules.qx.list"]);
  fs.appendFileSync(path.join(dir, "rules", "fw-modules.clash.yaml"), "# out of sync\n");
  assert.equal(invoke(), 1);
}));

const report = { total: results.length, passed: results.filter(result => result.passed).length, failed: results.filter(result => !result.passed).length, results };
if (process.env.RULES_TEST_REPORT) fs.writeFileSync(process.env.RULES_TEST_REPORT, JSON.stringify(report, null, 2) + "\n");
for (const result of results) console.log(`${result.passed ? "PASS" : "FAIL"} ${result.name}${result.error ? "\n" + result.error : ""}`);
console.log(`Rules: ${report.passed}/${report.total} passed`);
if (report.failed) process.exitCode = 1;
