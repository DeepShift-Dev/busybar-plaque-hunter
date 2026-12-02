// What a control means (src/input.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { decode } from "../src/input.ts";

test("the wheel turns by its clicks", () => {
  assert.deepEqual(decode({ key: "encoder", action: "clockwise", delta: 1 }), { kind: "turn", delta: 1 });
  assert.deepEqual(decode({ key: "encoder", action: "counterclockwise", delta: -1 }), { kind: "turn", delta: -1 });
});

test("a button counts once, whether tapped or held", () => {
  for (const key of ["start", "ok", "back"] as const) {
    assert.equal(decode({ key, action: "press" }), null);
    assert.deepEqual(decode({ key, action: "short" }), { kind: key });
    assert.deepEqual(decode({ key, action: "long" }), { kind: key });
    assert.equal(decode({ key, action: "repeat" }), null);
    assert.equal(decode({ key, action: "release" }), null);
  }
});
