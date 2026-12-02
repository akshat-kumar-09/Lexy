import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { describe, it } from "node:test";
import { frontendApiFromPublishableKey, pemFromJwks } from "../lib/clerkJwtKey";

const pk = (host: string, kind = "test") => `pk_${kind}_${Buffer.from(`${host}$`).toString("base64")}`;

describe("frontendApiFromPublishableKey", () => {
  it("reads the Frontend API host out of a publishable key", () => {
    assert.equal(frontendApiFromPublishableKey(pk("cool-jaybird-51.clerk.accounts.dev")), "cool-jaybird-51.clerk.accounts.dev");
    assert.equal(frontendApiFromPublishableKey(pk("clerk.lexy.app", "live")), "clerk.lexy.app");
  });

  it("refuses anything that isn't a publishable key", () => {
    assert.equal(frontendApiFromPublishableKey(undefined), null);
    assert.equal(frontendApiFromPublishableKey("sk_test_abc"), null);
    assert.equal(frontendApiFromPublishableKey(pk("not a host/../x")), null);
  });
});

describe("pemFromJwks", () => {
  const { publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = publicKey.export({ format: "jwk" });

  it("turns Clerk's RSA signing key into a PEM", () => {
    const pem = pemFromJwks({ keys: [{ ...jwk, use: "sig", kid: "ins_x", alg: "RS256" }] });
    assert.equal(pem, publicKey.export({ type: "spki", format: "pem" }).toString());
  });

  it("skips keys it can't use and gives up on junk", () => {
    assert.equal(pemFromJwks({ keys: [{ kty: "EC", use: "sig" }] }), null);
    assert.equal(pemFromJwks({ keys: [{ ...jwk, use: "enc" }] }), null);
    assert.equal(pemFromJwks(null), null);
    assert.equal(pemFromJwks({ keys: "nope" }), null);
  });
});
