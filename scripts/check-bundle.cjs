// Loads dist/extension.js the way VS Code would (with a stand-in "vscode" module)

const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");

const bundle = path.join(__dirname, "..", "dist", "extension.js");

const stub = new Proxy(function () {}, {
  get: () => stub,
  apply: () => stub,
  construct: () => stub,
});

const names = new Set(
  [...fs.readFileSync(bundle, "utf8").matchAll(/\.([A-Za-z_$][\w$]*)/g)].map(
    (m) => m[1],
  ),
);
const vscode = Object.fromEntries([...names].map((name) => [name, stub]));

const load = Module._load;
Module._load = function (request, ...rest) {
  return request === "vscode" ? vscode : load.call(this, request, ...rest);
};

try {
  const extension = require(bundle);
  if (typeof extension.activate !== "function")
    throw new Error("dist/extension.js has no activate() export");
  console.log("Bundle OK: dist/extension.js loads and exports activate().");
} catch (error) {
  console.error(`Bundle check failed:\n${error.stack}`);
  process.exit(1);
}
