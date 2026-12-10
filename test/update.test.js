import assert from "node:assert/strict";
import { test } from "node:test";

import { compareVersions } from "../src/helpers/version.js";

test("versions are compared as numbers, not as text", () => {
  assert.ok(compareVersions("5.10.0", "5.7.1") > 0);
  assert.ok(compareVersions("5.7.1", "5.10") < 0);
  assert.equal(compareVersions("5.7", "5.7.0"), 0);
});
