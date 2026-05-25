# AdPages Lead Audit Assistant for Slack

Slack app distribution scaffold for checking local-service lead quality before a team spends time on follow-up. The current artifact is local-only: it generates slash-command responses, modal payloads, and Markdown summaries from pasted lead details without hosting a backend or calling Slack APIs.

## What It Does

- Scores a lead for contact path, landing-page URL, attribution, consent, and follow-up context.
- Builds Slack Block Kit message JSON that can be returned by a slash command handler.
- Builds a modal view payload that a future production handler can pass to `views.open`.
- Provides a Slack app manifest with a `/adpages-lead` command and minimal `commands` scope.

It does not fetch landing pages, enrich contacts, call AI APIs, send webhooks, store leads, or require Slack tokens locally.

## Folder

```text
integrations/slack/adpages-lead-audit-assistant/
  bin/adpages-slack-lead-audit.mjs
  config/slack-app-manifest.json
  examples/sample-lead.json
  scripts/check.mjs
  scripts/smoke.mjs
  src/lead-audit.mjs
  PRIVACY.md
  README.md
```

## Local Checks

From the repository root:

```sh
npm --prefix integrations/slack/adpages-lead-audit-assistant run check
npm --prefix integrations/slack/adpages-lead-audit-assistant run smoke
```

Generate example payloads:

```sh
npm --prefix integrations/slack/adpages-lead-audit-assistant run sample:message
npm --prefix integrations/slack/adpages-lead-audit-assistant run sample:modal
```

Or call the CLI directly:

```sh
node integrations/slack/adpages-lead-audit-assistant/bin/adpages-slack-lead-audit.mjs \
  --command-text 'business="Example Plumbing" url=https://example.com/plumber phone="08 9000 0000" source=google campaign=emergency-plumber suburb=Perth service=plumbing consent=yes' \
  --format message
```

Supported output formats are `audit`, `message`, `slash-response`, `modal`, `markdown`, and `all`.

## Slack Manifest

`config/slack-app-manifest.json` is a starter Slack app manifest. Before installing it in a real workspace, replace the placeholder request URLs:

- `features.slash_commands[0].url`
- `settings.interactivity.request_url`

The starter manifest intentionally requests only the `commands` bot scope. A production version should add `chat:write` only if it posts outside slash-command responses, and should document that expanded scope in the privacy notes and listing copy.

## Productionization Notes

This folder does not include a hosted Slack backend. A production handler still needs to:

- verify Slack signing secrets on every request;
- acknowledge slash commands inside Slack's timing requirements;
- call `views.open` with the generated modal payload when a modal is needed;
- handle modal submissions and button interactions;
- keep any CRM, Sheets, Slack channel, or hosted report delivery opt-in;
- add rate limiting, logging redaction, support links, and incident handling;
- run a real workspace install test before Slack App Directory submission.

## Publishing Position

This is a credible Slack App Directory or public GitHub integration opportunity, not a submitted Slack app. The free artifact is the local lead-quality assistant and payload generator. Later paid paths could include hosted audit intake, CRM routing, agency lead triage queues, saved scoring rules, or weekly lead-quality reports.

## Publish Blockers

- Real HTTPS Slack request URLs and a deployed request handler are not included.
- Slack signing-secret verification and OAuth install flow are not implemented.
- Final app icon, screenshots, support URL, public privacy URL, and marketplace listing copy are missing.
- Needs a real Slack workspace install and slash-command/modal interaction test.
- Any external lead enrichment, CRM write, Sheets write, or channel posting must be added as a separately reviewed opt-in data flow.

## Publisher

Built by [AdPages from A1 Local](https://a1local.com.au/extensions/) as a free, dependency-light resource for local-service marketers, web designers, and small business site owners.
