# Pigeon MCP Server

Local MCP server so Cursor, Claude Code, Codex, and Grok can send mail and manage domains through [Pigeon](https://github.com/pigeonfs/pigeon).

## Install

```bash
npx -y github:pigeonfs/pigeon-mcp
```

You can start without a key and call `signup_account` with an email. That creates the account, sends a confirmation message, and returns an API key. The key cannot send until the address is confirmed. Call `get_account` until `confirmed` is true, then add the key to the client config below.

A sending domain must be verified before `send_email`.

## Cursor

```json
{
  "mcpServers": {
    "pigeon": {
      "command": "npx",
      "args": ["-y", "github:pigeonfs/pigeon-mcp"],
      "env": {
        "PIGEON_API_KEY": "pg_xxxxxxxxx",
        "PIGEON_BASE_URL": "https://pigeonfs.com",
        "SENDER_EMAIL_ADDRESS": "ada@yourdomain.com"
      }
    }
  }
}
```

## Claude Code

```bash
claude mcp add pigeon \
  -e PIGEON_API_KEY=pg_xxxxxxxxx \
  -e PIGEON_BASE_URL=https://pigeonfs.com \
  -e SENDER_EMAIL_ADDRESS=ada@yourdomain.com \
  -- npx -y github:pigeonfs/pigeon-mcp
```

## Codex

```toml
[mcp_servers.pigeon]
command = "npx"
args = ["-y", "github:pigeonfs/pigeon-mcp"]

[mcp_servers.pigeon.env]
PIGEON_API_KEY = "pg_xxxxxxxxx"
PIGEON_BASE_URL = "https://pigeonfs.com"
SENDER_EMAIL_ADDRESS = "ada@yourdomain.com"
```

## Grok

Add this to `~/.grok/config.toml`. Use a full access key when the agent should verify a domain. `PIGEON_BASE_URL` for the hosted app is `https://pigeonfs.com`.

```toml
[mcp_servers.pigeon]
command = "npx"
args = ["-y", "github:pigeonfs/pigeon-mcp"]
enabled = true

[mcp_servers.pigeon.env]
PIGEON_API_KEY = "pg_xxxxxxxxx"
PIGEON_BASE_URL = "https://pigeonfs.com"
SENDER_EMAIL_ADDRESS = "ada@yourdomain.com"
```

Then ask Grok to verify the domain, and to create a newsletter. `verify_domain` rechecks DNS. `create_newsletter` returns `url`, the public subscribe page. It does not send an issue. `create_newsletter_issue` saves the HTML issue. `publish_newsletter_issue` sends that issue to confirmed readers.

The same page can be created without the agent:

```bash
curl -X POST https://pigeonfs.com/api/newsletters \
  -H "Authorization: Bearer $PIGEON_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"Pigeon notes","from":"Pigeon <ada@yourdomain.com>","description":"Notes from the API."}'
```

## Tools

- **Account:** `signup_account`, `get_account`
- **Emails:** `send_email`, `list_emails`, `get_email`, `cancel_email`
- **Domains:** `list_domains`, `create_domain`, `verify_domain` (create/verify need a full access key)
- **Newsletters:** `list_newsletters`, `create_newsletter`, `get_newsletter`, `create_newsletter_issue`, `publish_newsletter_issue`
- **Contacts:** `create_contact`
- **Automations:** `trigger_automation`

Flags: `--key`, `--sender`. Env: `PIGEON_API_KEY`, `PIGEON_BASE_URL`, `SENDER_EMAIL_ADDRESS`.

## License

MIT
