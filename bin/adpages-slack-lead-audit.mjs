#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import process from "node:process";
import {
  auditLead,
  buildLeadAuditModal,
  buildMarkdownReport,
  buildSlackMessage,
  buildSlashCommandResponse,
  parseSlashCommandText
} from "../src/lead-audit.mjs";

const root = new URL("../", import.meta.url);

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const format = args.format ?? "message";
  const lead = await loadLead(args);
  const output = render(format, lead);

  if (args.out) {
    await writeFile(args.out, typeof output === "string" ? output : `${JSON.stringify(output, null, 2)}\n`, "utf8");
    return;
  }

  process.stdout.write(typeof output === "string" ? output : `${JSON.stringify(output, null, 2)}\n`);
}

function render(format, lead) {
  switch (format) {
    case "audit":
      return auditLead(lead);
    case "message":
      return buildSlackMessage(lead);
    case "slash-response":
      return buildSlashCommandResponse(lead);
    case "modal":
      return buildLeadAuditModal(lead);
    case "markdown":
      return buildMarkdownReport(lead);
    case "all":
      return {
        audit: auditLead(lead),
        slashResponse: buildSlashCommandResponse(lead),
        modal: buildLeadAuditModal(lead),
        markdown: buildMarkdownReport(lead)
      };
    default:
      throw new Error(`Unsupported format "${format}". Use audit, message, slash-response, modal, markdown, or all.`);
  }
}

async function loadLead(args) {
  if (args.commandText) {
    return parseSlashCommandText(args.commandText);
  }

  const input = args.input
    ? new URL(args.input, `file://${process.cwd()}/`)
    : new URL("examples/sample-lead.json", root);
  return JSON.parse(await readFile(input, "utf8"));
}

function parseArgs(argv) {
  const args = {};

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) {
      continue;
    }

    const key = arg.slice(2);
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) {
      args[toCamel(key)] = true;
      continue;
    }

    args[toCamel(key)] = value;
    index += 1;
  }

  return args;
}

function toCamel(value) {
  return value.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
