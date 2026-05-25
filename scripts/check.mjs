import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const requiredFiles = [
  "package.json",
  "README.md",
  "PRIVACY.md",
  "config/slack-app-manifest.json",
  "examples/sample-lead.json",
  "src/lead-audit.mjs",
  "bin/adpages-slack-lead-audit.mjs",
  "scripts/check.mjs",
  "scripts/smoke.mjs"
];

const localSourceFiles = [
  "src/lead-audit.mjs",
  "bin/adpages-slack-lead-audit.mjs",
  "scripts/check.mjs",
  "scripts/smoke.mjs"
];
const networkPattern = new RegExp([
  "f" + "etch\\s*\\(",
  "XML" + "HttpRequest",
  "send" + "Beacon",
  "Web" + "Socket",
  "Event" + "Source",
  "node:" + "https",
  "node:" + "http"
].join("|"));
const secretPattern = new RegExp([
  "SLACK_" + "BOT_TOKEN",
  "SLACK_" + "SIGNING_SECRET",
  "xox[baprs]-"
].join("|"), "i");

async function main() {
  for (const file of requiredFiles) {
    const content = await readText(file);
    assert(content.trim().length > 0, `${file} must not be empty`);
  }

  const packageJson = JSON.parse(await readText("package.json"));
  assert(packageJson.type === "module", "package.json must use type=module");
  assert(packageJson.private === true, "package.json must stay private until publishing path is final");
  assert(packageJson.scripts?.check, "package.json must define a check script");
  assert(packageJson.scripts?.smoke, "package.json must define a smoke script");
  assert(!packageJson.dependencies, "scaffold should not add runtime dependencies");

  const manifest = JSON.parse(await readText("config/slack-app-manifest.json"));
  const slashCommand = manifest.features?.slash_commands?.[0];
  assert(manifest.display_information?.name, "Slack manifest must define display_information.name");
  assert(slashCommand?.command === "/adpages-lead", "Slack manifest must define /adpages-lead slash command");
  assert(/^https:\/\//.test(slashCommand.url), "Slack slash command URL must be HTTPS");
  assert(manifest.settings?.interactivity?.is_enabled === true, "Slack interactivity must be enabled for modal submissions");
  assert(/^https:\/\//.test(manifest.settings.interactivity.request_url), "Slack interactivity URL must be HTTPS");
  assert(manifest.oauth_config?.scopes?.bot?.includes("commands"), "Slack manifest must request commands scope");
  assert(!manifest.oauth_config.scopes.bot.includes("channels:history"), "Slack manifest should not request channel history");
  assert(!manifest.oauth_config.scopes.bot.includes("users:read.email"), "Slack manifest should not request user email access");

  JSON.parse(await readText("examples/sample-lead.json"));

  for (const file of localSourceFiles) {
    const content = await readText(file);
    assert(!networkPattern.test(content), `${file} must not make network calls`);
    assert(!secretPattern.test(content), `${file} must not contain Slack secrets`);
  }

  const readme = await readText("README.md");
  assert(readme.includes("Publish Blockers"), "README must list publish blockers");
  assert(readme.includes("verify Slack signing secrets"), "README must mention Slack request verification");

  const privacy = await readText("PRIVACY.md");
  assert(privacy.includes("does not make network calls"), "PRIVACY must disclose local-only network behavior");

  console.log("slack lead audit assistant check ok");
}

async function readText(file) {
  return readFile(new URL(file, root), "utf8");
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
