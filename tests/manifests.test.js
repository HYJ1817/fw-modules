"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { generateIndex, writeManifests } = require("../scripts/generate-index");
const tests = [];
const test = (name, run) => tests.push({ name, run });

function fixture(run) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fw-manifests-"));
  fs.mkdirSync(path.join(root, "widgets"));
  function widget(file, id) {
    fs.writeFileSync(path.join(root, "widgets", file), "var WidgetMetadata = " + JSON.stringify({ id, title: id, version: "1.0.0" }) + ";\n");
  }
  widget("a.js", "test.a"); widget("b.js", "test.b");
  const groups = [
    { file: path.join(root, "group-a.fwd"), title: "A", files: ["a.js"] },
    { file: path.join(root, "group-b.fwd"), title: "B", files: ["b.js"] },
  ];
  for (const [i, group] of groups.entries()) fs.writeFileSync(group.file, JSON.stringify({ title: group.title,
    widgets: [{ id: i ? "test.b" : "test.a", version: "1.0.0", url: "https://previous.invalid/widget.js", type: "url" }] }));
  const options = { root, groups, commit: "a".repeat(40), checkPinned: false };
  const before = () => groups.map(group => fs.readFileSync(group.file, "utf8"));
  try { run({ root, groups, options, before, widget }); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

test("unassigned widgets fail before any manifest is written", () => fixture(({ options, before, widget }) => {
  const original = before(); widget("new.js", "test.new");
  assert.throws(() => generateIndex(options), /没有归入任何分组/);
  assert.deepEqual(before(), original);
}));

test("removal is rejected even if a replacement keeps the entry count unchanged", () => fixture(({ options, groups, before, widget }) => {
  const original = before(); widget("a.js", "test.replacement");
  assert.throws(() => generateIndex(options), /拒绝删除已有组件.*test.a/);
  assert.deepEqual(before(), original);
  generateIndex({ ...options, allowShrink: true });
  assert.equal(JSON.parse(fs.readFileSync(groups[0].file)).widgets[0].id, "test.replacement");
}));

test("moving an existing ID between groups is allowed and preserves extra fields", () => fixture(({ options, groups }) => {
  groups[0].files = ["b.js"]; groups[1].files = ["a.js"];
  const result = generateIndex(options);
  assert.equal(result.widgets, 2);
  const widget = JSON.parse(fs.readFileSync(groups[1].file)).widgets[0];
  assert.equal(widget.id, "test.a"); assert.equal(widget.type, "url");
  assert.match(widget.url, /@a{40}\/widgets\/a\.js$/);
}));

test("duplicate IDs or files and corrupt previous manifests do not overwrite outputs", () => {
  fixture(({ options, before, widget }) => {
    const original = before(); widget("b.js", "test.a");
    assert.throws(() => generateIndex(options), /ID 重复/); assert.deepEqual(before(), original);
  });
  fixture(({ options, groups, before }) => {
    groups[1].files = ["a.js"];
    const original = before(); assert.throws(() => generateIndex(options), /文件重复/); assert.deepEqual(before(), original);
  });
  fixture(({ options, groups, before }) => {
    fs.writeFileSync(groups[0].file, "{broken");
    const original = before(); assert.throws(() => generateIndex(options), /旧清单不可读/); assert.deepEqual(before(), original);
  });
});

test("failure while staging leaves all old outputs intact and cleans temporary files", () => fixture(({ root, groups, before }) => {
  const original = before(); let writes = 0;
  const io = { ...fs, writeFileSync(...args) { if (++writes === 2) throw new Error("disk full"); return fs.writeFileSync(...args); } };
  assert.throws(() => writeManifests(groups.map(group => ({ file: group.file, text: "new" })), io), /disk full/);
  assert.deepEqual(before(), original);
  assert.equal(fs.readdirSync(root).some(name => name.includes(".tmp-")), false);
}));

test("failure replacing a later manifest rolls back already replaced files", () => fixture(({ root, groups, before }) => {
  const original = before(); let renames = 0;
  const io = { ...fs, renameSync(...args) { if (++renames === 2) throw new Error("rename failed"); return fs.renameSync(...args); } };
  assert.throws(() => writeManifests(groups.map(group => ({ file: group.file, text: "new" })), io), /rename failed/);
  assert.deepEqual(before(), original);
  assert.equal(fs.readdirSync(root).some(name => name.includes(".tmp-")), false);
}));

test("release pin validation rejects uncommitted/mismatched component contents", () => fixture(({ root, options, before }) => {
  const { execFileSync } = require("node:child_process");
  const git = args => execFileSync("git", args, { cwd: root, stdio: "pipe", encoding: "utf8" }).trim();
  git(["init", "-q"]);
  fs.writeFileSync(path.join(root, "icon.png"), "fixture icon");
  git(["add", "."]);
  git(["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-qm", "fixture"]);
  const commit = git(["rev-parse", "HEAD"]);
  generateIndex({ ...options, commit, checkPinned: true });
  fs.appendFileSync(path.join(root, "widgets/a.js"), "// uncommitted change\n");
  const original = before();
  assert.throws(() => generateIndex({ ...options, commit, checkPinned: true }), /尚未提交/);
  assert.deepEqual(before(), original);
}));

for (const { name, run } of tests) { run(); console.log("PASS " + name); }
console.log("Manifests: " + tests.length + " groups passed");
