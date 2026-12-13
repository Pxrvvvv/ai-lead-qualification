# AI lead capture and qualification

An n8n sales workflow that accepts enquiries from a form or webhook, checks HubSpot for existing contacts and drafts follow-up emails for human review. Gemini interprets the enquiry. JavaScript assigns a fixed score to each buying intent.

**Demo configuration.** Import [workflow.json](workflow.json) into a test workspace. All five scheduled delays are **one minute each**, including steps labelled Day 2, Day 5 and Day 10. Use a test inbox and synthetic leads.

## Workflow

```mermaid
flowchart TD
  A[Form or POST webhook] --> B{Valid fields?}
  B -->|No| C[Log rejection and notify reviewer]
  B -->|Yes| D{Email already in HubSpot?}
  D -->|Yes| E[Mark contact Duplicate]
  D -->|No| F[Classify with Gemini]
  F -->|Error| G[Fallback to unclear]
  F -->|Success| H[Validate output and score intent]
  G --> H
  H --> I[Upsert contact, create deal and add note]
  I --> J[Log in Sheets]
  J --> K[Record Supabase activity]
  J --> L{Lead tier}
  L -->|Hot| M[Alert sales in Slack]
  M --> N[Draft email with Gemini]
  L -->|Warm or Nurture| N
  L -->|Disqualified| O[End outreach]
  N --> P{Review form}
  P -->|Reject| Q[Stop]
  P -->|Approve or edit| R[Send initial email]
  R -->|Hot| S[Three follow-ups]
  R -->|Warm or Nurture| T[Mark nurturing and send two follow-ups]
```

## How scoring works

| Intent | Points | Tier | HubSpot deal stage |
|---|---:|---|---|
| ready_to_buy | 90 | Hot | qualifiedtobuy |
| evaluating | 70 | Warm | appointmentscheduled |
| information_only | 50 | Nurture | appointmentscheduled |
| unclear | 40 | Nurture | appointmentscheduled |
| not_a_fit | 10 | Disqualified | closedlost |

Budget is recorded separately. It adds no points. The appointment stage is a label in this demo and does not book a meeting.

## Set up a test run

1. Import the workflow and leave it inactive. Select your own n8n credentials for HubSpot, Google Sheets, Gmail, Gemini, Slack and Supabase. Choose a supported model in both Gemini nodes. Reconnect a separate error workflow if you use one.
2. In **route code**, replace `REPLACE_WITH_HUBSPOT_OWNER_ID`. Verify stage IDs, the deal-to-note association and HubSpot property mappings. Contacts use `lead_source` and `lead_status`. Deals also use `lead_score` and `next_action`. Check allowed values for custom properties.
3. Select a spreadsheet and tab in each Sheets node. Create the following headers and refresh the mappings.

   | Node | Headers in order |
   |---|---|
   | Validation_failed | full_name, email, company, requirements, budget, lead_source, received_at, phone, rejected_reason |
   | log new lead | timestamp, email, lead_source, outcome, contact_id, deal_id |

4. In Supabase, configure an `activity_log` table with text fields `email`, `event`, `lead_tier`, `intent`, `deal_id` and an integer `lead_score`. Check access with a test row. Inspect this node separately because its errors can be passed through.
5. Select a private test channel in Slack. Replace the two reviewer addresses ending in `.invalid`. Use only an inbox you control for the lead email. The review request links to a waiting form with Approve, Edit and Reject options.
6. Start with the form or send this sample JSON to the Webhook node's test URL using POST. Replace the email before testing delivery. Validation expects a formatted email, a website containing `https` and a ten-digit phone number.

```json
{
  "name": "Demo Lead",
  "email": "lead@example.invalid",
  "company": "Example Studio",
  "website": "https://example.com",
  "phone": "9876543210",
  "service": "CRM automation",
  "requirements": "We are evaluating a CRM integration and would like a demo.",
  "budget": "$500-$2000"
}
```

## Checks and limits

Run `node test.cjs` with Node.js to check the workflow connections and exercise the embedded JavaScript against five intent cases, missing output and a model failure. These checks run offline. Live account integrations and n8n import still need verification.

- Test a repeated email. The existing contact should be marked Duplicate and skip scoring.
- Test a short phone number. Expect the rejection branch before HubSpot.
- Reject a draft and verify that no lead email goes out. Check the edited subject and body separately on an approved test.
- A model failure defaults to Nurture. The validation flags do not block drafting. Review the evidence before approving.
- Only the initial message has an approval step. Before live outreach, add checks for replies, opt-outs and duplicate sends, protect the webhook and configure real delays.

## Changes in this shareable copy

Removed credential references, pinned data, account-specific destinations and the original error workflow link. Regenerated trigger identifiers. Aligned the webhook website and requirement fields with the form, used the shared validation output for classification and Slack, added a service fallback in notes and corrected the deal owner expression. Scoring and wait durations are unchanged.
