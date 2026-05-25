import { readFile } from "node:fs/promises";
import {
  auditLead,
  buildLeadAuditModal,
  buildMarkdownReport,
  buildSlashCommandResponse,
  parseSlashCommandText
} from "../src/lead-audit.mjs";

const sample = JSON.parse(await readFile(new URL("../examples/sample-lead.json", import.meta.url), "utf8"));

const audit = auditLead(sample);
assert(audit.score >= 85, "sample lead should score as ready");
assert(audit.checks.length >= 5, "audit should include practical checks");

const response = buildSlashCommandResponse(sample);
assert(response.response_type === "ephemeral", "slash response should be ephemeral by default");
assert(response.blocks.some((block) => block.type === "actions"), "sample response should include landing-page action");

const modal = buildLeadAuditModal(sample);
assert(modal.type === "modal", "modal payload must use modal type");
assert(modal.blocks.some((block) => block.block_id === "business_name"), "modal should include business input");

const parsed = parseSlashCommandText('business="Perth Electrical" url=https://example.com/electrician phone="08 9111 1111" source=google campaign=sparky consent=yes');
assert(parsed.businessName === "Perth Electrical", "slash parser should parse quoted business name");
assert(parsed.landingPageUrl === "https://example.com/electrician", "slash parser should parse URL");

const markdown = buildMarkdownReport(parsed);
assert(markdown.includes("Lead Audit: Perth Electrical"), "markdown should include parsed business name");

console.log("slack lead audit assistant smoke ok");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}
