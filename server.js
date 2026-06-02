import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { promises as fs } from 'fs';
import z from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
export const DOCS_DIR = join(__dirname, 'docs');
export const _githubRequestTimes = [];

export function _githubHeaders() {
    const token = process.env.GITHUB_TOKEN?.trim() ?? '';

    return {
        Accept: 'application/vnd.github.v3+json',
        Authorization: `Bearer ${token}`,
    };
}

export function _checkGitHubRateLimit() {
    const now = Date.now();
    const windowMs = 60_000;
    const limit = 30;

    while (_githubRequestTimes.length > 0 && now - _githubRequestTimes[0] > windowMs) {
        _githubRequestTimes.shift();
    }

    if (_githubRequestTimes.length >= limit) {
        return `Rate limit exceeded: ${_githubRequestTimes.length} requests in the last minute. Please wait before calling GitHub again.`;
    }

    return null;
}

function _recordGitHubRequest() {
    _githubRequestTimes.push(Date.now());
}

function _encodeGitHubPath(path) {
    return path
        .split('/')
        .filter(Boolean)
        .map(encodeURIComponent)
        .join('/');
}

async function _fetchGitHub(endpoint) {
    const headers = _githubHeaders();
    _recordGitHubRequest();

    const response = await fetch(`https://api.github.com${endpoint}`, {
        headers,
    });

    return response;
}

export async function getRepository() {
    const owner = process.env.GITHUB_REPO_OWNER?.trim();
    const repo = process.env.GITHUB_REPO_NAME?.trim();

    if (!owner || !repo) {
        return 'Error: GITHUB_REPO_OWNER and GITHUB_REPO_NAME must be set in environment variables.';
    }

    if (!process.env.GITHUB_TOKEN?.trim()) {
        return 'Error: GITHUB_TOKEN is required to fetch repository data from GitHub.';
    }

    const rateError = _checkGitHubRateLimit();
    if (rateError) {
        return `Error: ${rateError}`;
    }

    try {
        const response = await _fetchGitHub(`/repos/${owner}/${repo}`);
        const payload = await response.json();

        if (!response.ok) {
            return `Error: GitHub repository request failed (${response.status}) - ${payload.message ?? 'Unknown error'}`;
        }

        return `Repository: ${payload.full_name}
Description: ${payload.description ?? 'No description'}
URL: ${payload.html_url}
Default Branch: ${payload.default_branch}`;
    } catch (error) {
        return `Error: Unable to fetch repository data. ${error?.message ?? ''}`;
    }
}

export async function getFileContent(path) {
    const inputSchema = z.string().trim().min(1, 'File path is required');
    const validation = inputSchema.safeParse(path);

    if (!validation.success) {
        return `Error: ${validation.error.issues.map((issue) => issue.message).join(', ')}`;
    }

    const owner = process.env.GITHUB_REPO_OWNER?.trim();
    const repo = process.env.GITHUB_REPO_NAME?.trim();

    if (!owner || !repo) {
        return 'Error: GITHUB_REPO_OWNER and GITHUB_REPO_NAME must be set in environment variables.';
    }

    if (!process.env.GITHUB_TOKEN?.trim()) {
        return 'Error: GITHUB_TOKEN is required to fetch file content from GitHub.';
    }

    const normalizedPath = validation.data.replace(/^\/+/, '');
    const encodedPath = _encodeGitHubPath(normalizedPath);

    const rateError = _checkGitHubRateLimit();
    if (rateError) {
        return `Error: ${rateError}`;
    }

    try {
        const response = await _fetchGitHub(`/repos/${owner}/${repo}/contents/${encodedPath}`);
        const payload = await response.json();

        if (!response.ok) {
            return `Error: GitHub file request failed (${response.status}) - ${payload.message ?? 'Unknown error'}`;
        }

        if (!payload.content || typeof payload.content !== 'string') {
            return `Error: GitHub returned unexpected file content structure for path: ${normalizedPath}`;
        }

        const content = Buffer.from(payload.content, 'base64').toString('utf8');
        return `File: ${normalizedPath}
---
${content}`;
    } catch (error) {
        return `Error: Unable to fetch file content. ${error?.message ?? ''}`;
    }
}

export async function searchDocs(query) {
    const cleaned = String(query ?? '').trim();

    if (!cleaned) {
        return 'Error: search query cannot be empty or whitespace only.';
    }

    try {
        const files = await fs.readdir(DOCS_DIR);
        const markdownFiles = files.filter((file) => file.toLowerCase().endsWith('.md'));

        if (markdownFiles.length === 0) {
            return `No markdown docs found in ${DOCS_DIR}`;
        }

        const lowerQuery = cleaned.toLowerCase();
        const hits = [];

        for (const file of markdownFiles) {
            const filePath = join(DOCS_DIR, file);
            const content = await fs.readFile(filePath, 'utf8');

            if (
                content.toLowerCase().includes(lowerQuery) ||
                file.toLowerCase().includes(lowerQuery)
            ) {
                const lines = content.split(/\r?\n/);
                const snippets = lines
                    .filter((line) => line.toLowerCase().includes(lowerQuery))
                    .slice(0, 4)
                    .map((line) => line.trim());

                hits.push({
                    file,
                    snippet: snippets.length > 0 ? snippets.join('\n') : lines.slice(0, 3).join('\n'),
                });
            }
        }

        if (hits.length === 0) {
            return `No matches found for "${cleaned}" in docs directory (${DOCS_DIR}).`;
        }

        return hits
            .map((hit) => `---
File: ${hit.file}
${hit.snippet}`)
            .join('\n');
    } catch (error) {
        return `Error: Unable to search docs. ${error?.message ?? ''}`;
    }
}

export async function startServer() {
    const server = new McpServer({
        name: 'simple-code-review-assistant',
        version: '1.0.0',
    });

    server.registerTool(
        'get_repository',
        {
            description: 'Get repository information from GitHub',
            inputSchema: {},
        },
        async () => ({
            content: [{ type: 'text', text: await getRepository() }],
        })
    );

    server.registerTool(
        'get_file_content',
        {
            description: 'Get file content from the configured GitHub repository',
            inputSchema: {
                path: z.string().min(1),
            },
        },
        async ({ path }) => ({
            content: [{ type: 'text', text: await getFileContent(path) }],
        })
    );

    server.registerTool(
        'search_docs',
        {
            description: 'Search markdown files in the local docs folder',
            inputSchema: {
                query: z.string().min(1),
            },
        },
        async ({ query }) => ({
            content: [{ type: 'text', text: await searchDocs(query) }],
        })
    );

    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error('MCP server started successfully');
    return true;
}

async function main() {
    await startServer();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    main().catch((error) => {
        console.error('Server startup failed:', error?.message ?? error);
        process.exit(1);
    });
}