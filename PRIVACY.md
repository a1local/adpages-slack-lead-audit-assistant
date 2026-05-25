# Privacy Notes

The current Slack Lead Audit Assistant scaffold runs locally and reads only the lead details supplied through the CLI, sample JSON file, or future slash-command text parser.

The current scaffold:

- does not make network calls;
- does not call Slack APIs from local scripts;
- does not require Slack tokens, signing secrets, cookies, API keys, or webhooks;
- does not fetch or inspect landing-page URLs;
- does not enrich contacts or call AI services;
- does not write lead data unless the CLI user explicitly passes `--out`;
- emits only local JSON or Markdown payloads for inspection and future handler wiring.

A production Slack app will receive lead details, team IDs, user IDs, channel IDs, command text, interaction payloads, and request metadata from Slack. That production version must add Slack request verification, retention rules, deletion/support contact details, and opt-in disclosure for any CRM, Sheets, reporting, AI, or channel-delivery integration.
