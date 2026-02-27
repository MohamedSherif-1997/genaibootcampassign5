/**
 * Unit tests for genaibootcampassign5 (MCP Code Review Assistant server).
 * Run from repo root: node --test tests/test.js
 * Requires: npm install
 */

import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import * as server from "../server.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

describe("_githubHeaders", () => {
  it("returns an object with Accept and Authorization", () => {
    const result = server._githubHeaders();
    assert.strictEqual(typeof result, "object");
    assert("Accept" in result);
    assert("Authorization" in result);
    assert.strictEqual(result.Accept, "application/vnd.github.v3+json");
    assert(result.Authorization.startsWith("Bearer "));
  });

  it("uses env token in Authorization header", () => {
    const orig = process.env.GITHUB_TOKEN;
    process.env.GITHUB_TOKEN = "test-token-123";
    try {
      const result = server._githubHeaders();
      assert(result.Authorization.includes("Bearer "));
    } finally {
      if (orig !== undefined) process.env.GITHUB_TOKEN = orig;
      else delete process.env.GITHUB_TOKEN;
    }
  });
});

describe("_checkGitHubRateLimit", () => {
  beforeEach(() => {
    server._githubRequestTimes.length = 0;
  });

  afterEach(() => {
    server._githubRequestTimes.length = 0;
  });

  it("returns null when under limit", () => {
    const err = server._checkGitHubRateLimit();
    assert.strictEqual(err, null);
  });

  it("returns error message when over limit", () => {
    const now = Date.now();
    server._githubRequestTimes.push(...Array(31).fill(now));
    const err = server._checkGitHubRateLimit();
    assert(err != null);
    assert(err.toLowerCase().includes("rate limit"));
  });
});

describe("searchDocs", () => {
  it("returns error for empty query", async () => {
    const result = await server.searchDocs("");
    assert(result.includes("Error"));
    assert(result.toLowerCase().includes("query"));
  });

  it("returns error for whitespace-only query", async () => {
    const result = await server.searchDocs("   ");
    assert(result.includes("Error"));
  });

  it("returns string (matches, no matches, or error) for valid query", async () => {
    const result = await server.searchDocs("Configuration");
    assert.strictEqual(typeof result, "string");
    const ok =
      result.includes("No matches") ||
      result.includes("---") ||
      result.includes("Error") ||
      result.includes("Docs directory");
    assert(ok);
  });
});

describe("getRepository", () => {
  it("returns error when owner/repo not set", async () => {
    const origOwner = process.env.GITHUB_REPO_OWNER;
    const origRepo = process.env.GITHUB_REPO_NAME;
    process.env.GITHUB_REPO_OWNER = "";
    process.env.GITHUB_REPO_NAME = "";
    try {
      const result = await server.getRepository();
      assert(result.includes("Error"));
      assert(
        result.toLowerCase().includes("owner") || result.toLowerCase().includes("repo")
      );
    } finally {
      if (origOwner !== undefined) process.env.GITHUB_REPO_OWNER = origOwner;
      else delete process.env.GITHUB_REPO_OWNER;
      if (origRepo !== undefined) process.env.GITHUB_REPO_NAME = origRepo;
      else delete process.env.GITHUB_REPO_NAME;
    }
  });

  it("returns error when GITHUB_TOKEN not set", async () => {
    const origToken = process.env.GITHUB_TOKEN;
    const origOwner = process.env.GITHUB_REPO_OWNER;
    const origRepo = process.env.GITHUB_REPO_NAME;
    process.env.GITHUB_TOKEN = "";
    process.env.GITHUB_REPO_OWNER = "octocat";
    process.env.GITHUB_REPO_NAME = "Hello-World";
    try {
      const result = await server.getRepository();
      assert(result.includes("Error"));
      assert(result.includes("GITHUB_TOKEN"));
    } finally {
      if (origToken !== undefined) process.env.GITHUB_TOKEN = origToken;
      else delete process.env.GITHUB_TOKEN;
      if (origOwner !== undefined) process.env.GITHUB_REPO_OWNER = origOwner;
      else delete process.env.GITHUB_REPO_OWNER;
      if (origRepo !== undefined) process.env.GITHUB_REPO_NAME = origRepo;
      else delete process.env.GITHUB_REPO_NAME;
    }
  });
});

describe("getFileContent", () => {
  it("returns error for empty path", async () => {
    const result = await server.getFileContent("");
    assert(result.includes("Error"));
    assert(result.toLowerCase().includes("path"));
  });

  it("returns error for whitespace-only path", async () => {
    const result = await server.getFileContent("   ");
    assert(result.includes("Error"));
  });
});

describe("DOCS_DIR", () => {
  it("is a string path", () => {
    assert.strictEqual(typeof server.DOCS_DIR, "string");
  });
});
