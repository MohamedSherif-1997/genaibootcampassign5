# API Guide

## Getting Started

This API provides access to repository information and code analysis. The MCP server exposes three tools

- **get_repository** – Get repository information from GitHub
- **search_docs** – Search local documentation (markdown in `/docs`)
- **get_file_content** – Get file content from the GitHub repository

### Authentication

Use GitHub token for authentication (set `GITHUB_TOKEN` in `.env`):

```
Authorization: Bearer your_token_here
```

### MCP Tools

| Tool | Purpose |
|------|---------|
| get_repository | Repository info (full_name, description, html_url, default_branch) |
| search_docs | Keyword search over markdown files in the `docs/` folder |
| get_file_content | Raw file content from the repo via GitHub API |

## Rate Limits

- 5000 requests per hour per token (GitHub API)
- 1000 requests per hour for unauthenticated requests
- The server applies its own rate limiting (e.g. 30 requests per minute) to avoid exceeding GitHub limits
