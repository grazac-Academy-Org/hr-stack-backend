const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const rootDir = path.resolve(__dirname, "..");

describe("Backend smoke checks", () => {
  it("has required package.json scripts", () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(rootDir, "package.json"), "utf8")
    );
    assert.ok(pkg.scripts.start, "start script should exist");
    assert.ok(pkg.scripts.lint, "lint script should exist");
    assert.ok(pkg.scripts.test, "test script should exist");
    assert.ok(pkg.scripts.build, "build script should exist");
  });

  it("has Prisma schema file", () => {
    const schemaPath = path.join(rootDir, "prisma", "schema.prisma");
    assert.ok(fs.existsSync(schemaPath), "prisma/schema.prisma should exist");
  });
});
