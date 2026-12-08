import test from "node:test";
import assert from "node:assert/strict";
import { parseInstagramUrl } from "../lib/url-validation.ts";

test("accepts canonical Instagram post, reel and TV links", () => {
  for (const url of [
    "https://www.instagram.com/p/ABC_def-123/",
    "https://instagram.com/reel/ABC_def-123/?igsh=abc",
    "https://www.instagram.com/tv/ABC_def-123/",
  ]) assert.equal(parseInstagramUrl(url)?.kind, "post");
});

test("distinguishes stories from highlights", () => {
  assert.equal(parseInstagramUrl("https://www.instagram.com/stories/example.user/123456789/")?.kind, "story");
  assert.equal(parseInstagramUrl("https://www.instagram.com/stories/highlights/123456789/")?.kind, "highlight");
  assert.equal(parseInstagramUrl("https://www.instagram.com/s/ABC_def-123/")?.kind, "highlight");
});

test("rejects unsafe hosts, schemes, credentials, ports and malformed paths", () => {
  const invalid = [
    "http://www.instagram.com/p/ABC_def-123/",
    "https://instagram.com.evil.example/p/ABC_def-123/",
    "https://evilinstagram.com/p/ABC_def-123/",
    "https://user:pass@instagram.com/p/ABC_def-123/",
    "https://instagram.com:444/p/ABC_def-123/",
    "https://instagram.com/p/ab/",
    "https://instagram.com/p/ABC_def-123/extra",
    "https://instagram.com/stories/example/abc/",
    "not a URL",
    "x".repeat(2_049),
  ];
  for (const url of invalid) assert.equal(parseInstagramUrl(url), null, url.slice(0, 80));
});
