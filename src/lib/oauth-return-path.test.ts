import assert from "node:assert/strict";
import { test } from "node:test";
import { oauthReturnPath } from "./oauth-return-path";

test("keeps local consent URLs with query strings and fragments", () => {
  assert.equal(
    oauthReturnPath("/.lovable/oauth/consent?authorization_id=abc#decision"),
    "/.lovable/oauth/consent?authorization_id=abc#decision",
  );
});

test("rejects external, protocol-relative, backslash, and control-character redirects", () => {
  for (const value of ["https://outside.invalid", "//outside.invalid", "/\\outside.invalid", "/safe\u0000path"]) {
    assert.equal(oauthReturnPath(value), "/");
  }
});