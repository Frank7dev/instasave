import test from "node:test";
import assert from "node:assert/strict";
import { openSession, sealSession, type InstagramSession } from "../lib/instagram.ts";

const secret = "test-secret-with-more-than-thirty-two-characters";
const session: InstagramSession = {
  accessToken: "token-value",
  userId: "123456789",
  username: "instasave_test",
  accountType: "Media_Creator",
  expiresAt: Date.now() + 60_000,
};

test("encrypted session round-trips without exposing plaintext", () => {
  const sealed = sealSession(session, secret);
  assert.equal(sealed.includes(session.accessToken), false);
  assert.deepEqual(openSession(sealed, secret), session);
});

test("tampered ciphertext and wrong keys are rejected", () => {
  const sealed = sealSession(session, secret);
  assert.equal(openSession(sealed.slice(0, -2) + "aa", secret), null);
  assert.equal(openSession(sealed, "a-different-secret-with-more-than-32-characters"), null);
});

test("expired sessions are rejected", () => {
  const expired = { ...session, expiresAt: Date.now() - 1_000 };
  assert.equal(openSession(sealSession(expired, secret), secret), null);
});

test("only HTTPS Instagram CDN hosts are trusted", async () => {
  const { isAllowedInstagramCdn } = await import("../lib/instagram.ts");
  assert.equal(isAllowedInstagramCdn("https://scontent.cdninstagram.com/media.jpg"), true);
  assert.equal(isAllowedInstagramCdn("https://scontent-ams4-1.xx.fbcdn.net/media.mp4"), true);
  assert.equal(isAllowedInstagramCdn("http://cdninstagram.com/media.jpg"), false);
  assert.equal(isAllowedInstagramCdn("https://cdninstagram.com.evil.example/media.jpg"), false);
  assert.equal(isAllowedInstagramCdn("https://example.com/media.jpg"), false);
});
