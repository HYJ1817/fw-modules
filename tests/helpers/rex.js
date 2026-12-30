"use strict";
// Contract-focused host double: synchronous two-argument storage, fresh VMs,
// non-2xx HTTP rejections, and shortcut methods that do not forward timeout.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ROOT = path.resolve(__dirname, "../..");
const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));

function load(file, options = {}) {
  const calls = [], logs = [], windows = [];
  const store = options.store || Object.create(null);
  const request = async input => {
    calls.push(clone(input));
    if (!options.transport) throw new Error("Unexpected network request: " + input.url);
    const response = await options.transport(clone(input));
    const status = response && response.statusCode;
    if (typeof status === "number" && (status < 200 || status >= 300)) throw new Error("HTTP " + status + ": fixture response");
    return clone(response);
  };
  const context = vm.createContext({
    console: Object.fromEntries(["log", "warn", "error", "info"].map(level => [level, (...args) => logs.push({ level, args })])),
    Date: options.Date || Date, setTimeout, clearTimeout,
    Widget: {
      storage: {
        get: key => Object.hasOwn(store, key) ? clone(store[key]) : null,
        set: (key, value) => { store[key] = clone(value); },
        remove: key => { delete store[key]; }, keys: () => Object.keys(store),
      },
      http: {
        request,
        get: (url, opts = {}) => request({ url, method: "GET", headers: opts.headers, params: opts.params }),
        post: (url, data, opts = {}) => request({ url, method: "POST", headers: opts.headers, data }),
      },
      html: { load(html) {
        const { JSDOM } = require("jsdom");
        const window = new JSDOM(String(html), { runScripts: "outside-only" }).window;
        window.eval(fs.readFileSync(path.join(ROOT, "node_modules/jquery/dist/jquery.js"), "utf8"));
        windows.push(window);
        return window.jQuery;
      } },
    },
  });
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), context, { filename: file, timeout: 5000 });
  return { module: context, calls, logs, store, close: () => windows.forEach(window => window.close()) };
}

module.exports = { load };
