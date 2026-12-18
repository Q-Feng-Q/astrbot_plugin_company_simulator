/* Unified local release check: Python, Node and Chromium; no live Provider. */
const { spawnSync } = require("node:child_process");
const { readdirSync } = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const node = process.execPath;
const unitFiles = ["test_office_layout.mjs", "test_office_lifecycle.cjs", "test_office_mesh_budget.mjs"];
const suites = readdirSync(__dirname).filter(name =>
  name === "office_browser.cjs" || (/^test_.+\.cjs$/.test(name) && !unitFiles.includes(name))
).sort();
const testPath = name => path.join("tests", name);
const checks = [
  ["Python / 插件功能", process.env.PYTHON || "python", ["-m", "unittest", "discover", "-s", "tests"]],
  ["Node / 楼层布局与画布生命周期", node, ["--test", ...unitFiles.map(testPath)]],
  ...suites.map(name => ["Chromium / " + name, node, [testPath(name)]]),
];

const failed = [];
for (const [label, command, args] of checks) {
  console.log("\n== " + label + " ==");
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", timeout: 120_000 });
  if (result.status !== 0) {
    const reason = result.error?.message || result.signal || "退出码 " + result.status;
    console.error("失败：" + label + "（" + reason + "）");
    failed.push(label);
  }
}
console.log("\n回归检查通过 " + (checks.length - failed.length) + "/" + checks.length + " 组");
if (failed.length) {
  console.error("未通过：" + failed.join("、"));
  process.exitCode = 1;
}
