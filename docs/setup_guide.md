# Setup Guide

## Prerequisites

- Node.js 18 or higher
- GitHub account and personal access token
- Git installed on your system

## Installation Steps

1. Clone the repository
2. Install dependencies: `npm install`
3. Configure environment variables (see Configuration below)
4. Run the server: `npm start` or `node server.js`
5. Test with client (in another terminal): `node client.js --test-all`

## Configuration

Create a `.env` file in the project root with:

- GITHUB_TOKEN
- GITHUB_REPO_OWNER
- GITHUB_REPO_NAME

## Troubleshooting

Common issues:

- **Invalid token**: Check your GitHub token permissions
- **Rate limit exceeded**: Wait or use a different token
- **Connection errors**: Check your internet connection
