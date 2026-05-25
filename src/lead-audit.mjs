const MAX_FIELD_LENGTH = 1900;

export function normalizeLead(raw = {}) {
  const lead = {
    businessName: clean(raw.businessName ?? raw.business ?? raw.company ?? raw.name),
    contactName: clean(raw.contactName ?? raw.contact ?? raw.person),
    email: clean(raw.email),
    phone: clean(raw.phone ?? raw.mobile),
    landingPageUrl: clean(raw.landingPageUrl ?? raw.url ?? raw.page),
    source: clean(raw.source ?? raw.utm_source),
    campaign: clean(raw.campaign ?? raw.utm_campaign),
    suburb: clean(raw.suburb ?? raw.location ?? raw.area),
    service: clean(raw.service ?? raw.need ?? raw.category),
    consent: clean(raw.consent ?? raw.permission ?? raw.optIn),
    notes: clean(raw.notes ?? raw.message ?? raw.context),
    capturedAt: clean(raw.capturedAt ?? raw.timestamp)
  };

  if (!lead.businessName) {
    lead.businessName = "Unknown business";
  }

  return lead;
}

export function parseSlashCommandText(text = "") {
  const fields = {};
  const pattern = /([a-zA-Z][a-zA-Z0-9_-]*)=("([^"]*)"|'([^']*)'|[^\s]+)/g;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    fields[match[1]] = match[3] ?? match[4] ?? match[2] ?? "";
  }

  if (!Object.keys(fields).length && text.trim()) {
    fields.notes = text.trim();
  }

  return normalizeLead(fields);
}

export function auditLead(raw = {}) {
  const lead = normalizeLead(raw);
  const checks = evaluateChecks(lead);
  const failCount = checks.filter((check) => check.level === "fail").length;
  const warnCount = checks.filter((check) => check.level === "warn").length;
  const score = Math.max(0, 100 - failCount * 24 - warnCount * 10);
  const status = score >= 85 ? "ready" : score >= 60 ? "review" : "blocked";
  const priority = status === "ready"
    ? "Ready for follow-up"
    : status === "review"
      ? "Review before follow-up"
      : "Fix lead data first";

  return {
    lead,
    score,
    status,
    priority,
    checks,
    nextActions: buildNextActions(checks, lead)
  };
}

export function buildSlashCommandResponse(raw = {}) {
  return buildSlackMessage(raw, { responseType: "ephemeral" });
}

export function buildSlackMessage(raw = {}, options = {}) {
  const audit = auditLead(raw);
  const { lead } = audit;
  const fields = [
    mrkdwnField("*Score*", `${audit.score}/100`),
    mrkdwnField("*Status*", audit.priority),
    mrkdwnField("*Source*", lead.source || "Missing"),
    mrkdwnField("*Campaign*", lead.campaign || "Missing"),
    mrkdwnField("*Contact*", contactSummary(lead)),
    mrkdwnField("*Service area*", [lead.service, lead.suburb].filter(Boolean).join(" in ") || "Missing")
  ];

  const blocks = [
    {
      type: "header",
      text: plainText(`Lead audit: ${truncate(lead.businessName, 120)}`)
    },
    {
      type: "section",
      fields
    },
    {
      type: "section",
      text: mrkdwnText(`*Top checks*\n${formatChecks(audit.checks)}`)
    },
    {
      type: "section",
      text: mrkdwnText(`*Next actions*\n${audit.nextActions.map((action) => `- ${action}`).join("\n")}`)
    }
  ];

  if (isHttpsUrl(lead.landingPageUrl)) {
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          action_id: "open_landing_page",
          text: plainText("Open landing page"),
          url: lead.landingPageUrl
        }
      ]
    });
  }

  blocks.push({
    type: "context",
    elements: [
      mrkdwnText("Generated locally by AdPages Lead Audit Assistant. No network calls were made.")
    ]
  });

  return {
    response_type: options.responseType ?? "ephemeral",
    text: `${lead.businessName} lead audit: ${audit.score}/100 - ${audit.priority}`,
    blocks
  };
}

export function buildLeadAuditModal(raw = {}) {
  const audit = auditLead(raw);
  const { lead } = audit;

  return {
    type: "modal",
    callback_id: "adpages_lead_audit_modal",
    title: plainText("Lead Audit"),
    submit: plainText("Save"),
    close: plainText("Cancel"),
    private_metadata: JSON.stringify({
      source: "adpages-lead-audit-assistant",
      status: audit.status,
      score: audit.score
    }),
    blocks: [
      inputBlock("business_name", "Business", "business_name_input", lead.businessName),
      inputBlock("contact_name", "Contact name", "contact_name_input", lead.contactName),
      inputBlock("landing_page", "Landing page URL", "landing_page_input", lead.landingPageUrl),
      inputBlock("source_campaign", "Source and campaign", "source_campaign_input", [lead.source, lead.campaign].filter(Boolean).join(" / ")),
      inputBlock("service_area", "Service and area", "service_area_input", [lead.service, lead.suburb].filter(Boolean).join(" in ")),
      inputBlock("notes", "Notes", "notes_input", lead.notes, true),
      {
        type: "section",
        text: mrkdwnText(`*Current audit:* ${audit.score}/100 - ${audit.priority}\n${formatChecks(audit.checks)}`)
      },
      {
        type: "context",
        elements: [
          mrkdwnText("Production handlers should verify Slack signatures before opening or saving this modal.")
        ]
      }
    ]
  };
}

export function buildMarkdownReport(raw = {}) {
  const audit = auditLead(raw);
  const { lead } = audit;
  const lines = [
    `# Lead Audit: ${lead.businessName}`,
    "",
    `Score: ${audit.score}/100`,
    `Status: ${audit.priority}`,
    "",
    "## Lead",
    "",
    `- Contact: ${contactSummary(lead)}`,
    `- Landing page: ${lead.landingPageUrl || "Missing"}`,
    `- Source: ${lead.source || "Missing"}`,
    `- Campaign: ${lead.campaign || "Missing"}`,
    `- Service/area: ${[lead.service, lead.suburb].filter(Boolean).join(" in ") || "Missing"}`,
    `- Consent: ${lead.consent || "Missing"}`,
    "",
    "## Checks",
    "",
    ...audit.checks.map((check) => `- ${check.level.toUpperCase()}: ${check.label} - ${check.detail}`),
    "",
    "## Next Actions",
    "",
    ...audit.nextActions.map((action) => `- ${action}`)
  ];

  return `${lines.join("\n")}\n`;
}

function evaluateChecks(lead) {
  return [
    lead.email || lead.phone
      ? pass("contact", "Contact path", "Phone or email is present.")
      : fail("contact", "Contact path", "Add a phone number or email before follow-up."),
    isHttpsUrl(lead.landingPageUrl)
      ? pass("landing_page", "Landing page", "Landing-page URL is present and uses HTTPS.")
      : lead.landingPageUrl
        ? fail("landing_page", "Landing page", "Landing-page URL should be a valid HTTPS URL.")
        : warn("landing_page", "Landing page", "Add the page that generated this lead."),
    lead.source || lead.campaign
      ? pass("attribution", "Attribution", "Source or campaign is present.")
      : warn("attribution", "Attribution", "Add source or campaign so quality can be reviewed later."),
    hasPositiveConsent(lead.consent)
      ? pass("consent", "Consent", "Consent or permission signal is present.")
      : warn("consent", "Consent", "Confirm consent or legitimate follow-up basis before outreach."),
    lead.service || lead.suburb || lead.notes
      ? pass("context", "Follow-up context", "Service, area, or notes are present.")
      : warn("context", "Follow-up context", "Add the service need, suburb, or message summary."),
    lead.capturedAt
      ? pass("timing", "Captured time", "Captured time is present.")
      : warn("timing", "Captured time", "Add captured time for response-time tracking.")
  ];
}

function buildNextActions(checks, lead) {
  const actions = checks
    .filter((check) => check.level !== "pass")
    .slice(0, 4)
    .map((check) => check.detail);

  if (!actions.length) {
    actions.push("Route to the owner or sales channel for follow-up.");
  }

  if (lead.notes && actions.length < 4) {
    actions.push("Use the notes to personalize the first reply.");
  }

  return actions;
}

function pass(id, label, detail) {
  return { id, label, level: "pass", detail };
}

function warn(id, label, detail) {
  return { id, label, level: "warn", detail };
}

function fail(id, label, detail) {
  return { id, label, level: "fail", detail };
}

function contactSummary(lead) {
  return [lead.contactName, lead.phone, lead.email].filter(Boolean).join(" / ") || "Missing";
}

function formatChecks(checks) {
  return checks
    .map((check) => `- *${check.level.toUpperCase()}* ${check.label}: ${check.detail}`)
    .join("\n");
}

function inputBlock(blockId, label, actionId, initialValue, multiline = false) {
  const element = {
    type: "plain_text_input",
    action_id: actionId,
    multiline
  };

  if (initialValue) {
    element.initial_value = truncate(initialValue, MAX_FIELD_LENGTH);
  }

  return {
    type: "input",
    block_id: blockId,
    optional: true,
    label: plainText(label),
    element
  };
}

function mrkdwnField(label, value) {
  return {
    type: "mrkdwn",
    text: `${label}\n${truncate(value, 240)}`
  };
}

function plainText(text) {
  return {
    type: "plain_text",
    text: truncate(String(text), 150),
    emoji: true
  };
}

function mrkdwnText(text) {
  return {
    type: "mrkdwn",
    text: truncate(String(text), 2800)
  };
}

function clean(value) {
  return String(value ?? "").trim();
}

function truncate(value, maxLength) {
  const text = String(value ?? "");
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}...` : text;
}

function isHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

function hasPositiveConsent(value) {
  return /^(yes|true|y|opted in|opt-in|consent|consented|permission|legitimate)$/i.test(String(value).trim());
}
