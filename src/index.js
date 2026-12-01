#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const apiKey = process.env.PIGEON_API_KEY || argValue("--key") || "";
const baseUrl = (process.env.PIGEON_BASE_URL || "https://pigeonfs.com").replace(/\/$/, "");
const defaultFrom = process.env.SENDER_EMAIL_ADDRESS || argValue("--sender") || "";

const server = new McpServer({
  name: "pigeon",
  version: "0.4.0"
});

server.tool(
  "signup_account",
  "Create a Pigeon account from an email. Sends the confirmation message. Returns an API key that cannot send until the address is confirmed. Does not need PIGEON_API_KEY.",
  { email: z.string().describe("Account email") },
  async ({ email }) => jsonResult(await publicApi("POST", "/api/signup", { email }))
);

server.tool("get_account", "Read whether the API key's account email is confirmed", {}, async () =>
  jsonResult(await api("GET", "/api/account"))
);

server.tool(
  "send_email",
  "Send an email through Pigeon from a verified domain",
  {
    from: z.string().optional().describe("From address. Defaults to SENDER_EMAIL_ADDRESS."),
    to: z.union([z.string(), z.array(z.string())]).describe("Recipient email(s)"),
    subject: z.string(),
    html: z.string().optional(),
    text: z.string().optional(),
    cc: z.union([z.string(), z.array(z.string())]).optional(),
    bcc: z.union([z.string(), z.array(z.string())]).optional(),
    reply_to: z.union([z.string(), z.array(z.string())]).optional()
  },
  async (args) => {
    const from = args.from || defaultFrom;
    if (!from) {
      return textResult("Provide from or set SENDER_EMAIL_ADDRESS / --sender");
    }
    if (!args.html && !args.text) {
      return textResult("Provide html or text");
    }
    const body = await api("POST", "/api/emails", {
      from,
      to: list(args.to),
      subject: args.subject,
      html: args.html,
      text: args.text,
      cc: list(args.cc),
      bcc: list(args.bcc),
      reply_to: list(args.reply_to)
    });
    return jsonResult(body);
  }
);

server.tool("list_emails", "List recent outbound emails", {
  status: z.string().optional(),
  q: z.string().optional()
}, async (args) => jsonResult(await api("GET", "/api/emails", null, args)));

server.tool("get_email", "Get one email by id", {
  id: z.string()
}, async ({ id }) => jsonResult(await api("GET", `/api/emails/${id}`)));

server.tool("cancel_email", "Cancel a queued email", {
  id: z.string()
}, async ({ id }) => jsonResult(await api("POST", `/api/emails/${id}/cancel`)));

server.tool("list_domains", "List sending domains", {}, async () =>
  jsonResult(await api("GET", "/api/domains"))
);

server.tool("create_domain", "Add a sending domain (full access API key)", {
  name: z.string(),
  region: z.string().optional()
}, async (args) => jsonResult(await api("POST", "/api/domains", args)));

server.tool("verify_domain", "Re-check domain DNS verification", {
  id: z.string()
}, async ({ id }) => jsonResult(await api("POST", `/api/domains/${id}/verify`)));

server.tool("create_contact", "Create an audience contact", {
  email: z.string(),
  name: z.string().optional()
}, async (args) => jsonResult(await api("POST", "/api/contacts", args)));

server.tool("trigger_automation", "Run an automation for a recipient", {
  id: z.string(),
  to: z.string().optional(),
  variables: z.record(z.string(), z.unknown()).optional()
}, async ({ id, ...payload }) =>
  jsonResult(await api("POST", `/api/automations/${id}/trigger`, payload))
);

server.tool("list_newsletters", "List newsletters and their public page links", {}, async () =>
  jsonResult(await api("GET", "/api/newsletters"))
);

server.tool(
  "create_newsletter",
  "Create a newsletter subscribe page and return its public url. Does not send an issue.",
  {
    name: z.string().describe("Letter name"),
    from: z
      .string()
      .optional()
      .describe("From address on a verified domain. Defaults to SENDER_EMAIL_ADDRESS."),
    description: z.string().optional(),
    design: z
      .string()
      .optional()
      .describe(
        "paper, butter, ink, sea, tomato, linen, night, postcard, ledger, bloom, signal, harbor, or folio"
      )
  },
  async (args) => {
    const from = args.from || defaultFrom;
    if (!from) {
      return textResult("Provide from or set SENDER_EMAIL_ADDRESS / --sender");
    }
    const body = await api("POST", "/api/newsletters", {
      name: args.name,
      from,
      description: args.description,
      design: args.design
    });
    return jsonResult(body);
  }
);

server.tool("get_newsletter", "Get one newsletter, including its public url", {
  id: z.string()
}, async ({ id }) => jsonResult(await api("GET", `/api/newsletters/${id}`)));

server.tool(
  "create_newsletter_issue",
  "Save an HTML issue on a newsletter. Does not send it. Confirmed readers receive it only after publish_newsletter_issue.",
  {
    newsletter_id: z.string().describe("Newsletter id from list_newsletters or get_newsletter"),
    name: z.string().describe("Issue name in the dashboard, up to 80 characters"),
    subject: z.string().describe("Email subject, up to 200 characters"),
    html: z.string().describe("HTML body. {{name}} and {{email}} are filled for each reader."),
    text: z.string().optional().describe("Plain text body. Derived from the HTML when omitted."),
    scheduled_at: z.string().optional().describe("ISO 8601 time. A future time keeps the issue scheduled.")
  },
  async (args) => {
    const body = await api("POST", `/api/newsletters/${args.newsletter_id}/campaigns`, {
      name: args.name,
      subject: args.subject,
      html: args.html,
      text: args.text,
      scheduled_at: args.scheduled_at
    });
    return jsonResult(body);
  }
);

server.tool(
  "publish_newsletter_issue",
  "Send a saved newsletter issue to confirmed readers. A second call reports that it was already sent.",
  {
    newsletter_id: z.string(),
    campaign_id: z.string().describe("Issue id returned by create_newsletter_issue")
  },
  async ({ newsletter_id, campaign_id }) =>
    jsonResult(
      await api("POST", `/api/newsletters/${newsletter_id}/campaigns/${campaign_id}/publish`)
    )
);

const transport = new StdioServerTransport();
await server.connect(transport);

function list(value) {
  if (value == null || value === "") return undefined;
  return Array.isArray(value) ? value : [value];
}

function jsonResult(data) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function textResult(text) {
  return { content: [{ type: "text", text }], isError: true };
}

async function publicApi(method, path, body, query) {
  return request(method, path, body, query, false);
}

async function api(method, path, body, query) {
  if (!apiKey) {
    throw new Error("Set PIGEON_API_KEY or call signup_account first");
  }
  return request(method, path, body, query, true);
}

async function request(method, path, body, query, authed) {
  const url = new URL(baseUrl + path);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value != null && value !== "") url.searchParams.set(key, String(value));
    }
  }
  const response = await fetch(url, {
    method,
    headers: {
      Accept: "application/json",
      ...(authed ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const detail = data?.name ? `${data.name}: ${data.message || response.statusText}` : null;
    throw new Error(detail || data?.message || response.statusText);
  }
  return data;
}

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return "";
  return process.argv[index + 1] || "";
}
