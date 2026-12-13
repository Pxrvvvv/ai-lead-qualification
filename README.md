# AI lead qualification with n8n

I built this workflow to help a sales team decide who to contact first. Someone asking “How much does this cost?” and someone saying “We’re ready to get started” might fill out the same form. I wanted the sales team to see the difference without having to read every enquiry right away.

I used Gemini to read each new enquiry and JavaScript to score it. The sales team can approve, edit or reject the first email before it goes out.

## What happens when a lead comes in?

Here’s a sample enquiry.

> We’re comparing a few options for connecting our CRM to our website. Can we see a demo?

If the details pass validation and the email is new to HubSpot, Gemini reads the message. If it labels the enquiry as `evaluating`, my JavaScript gives it **70 points**. That makes it a **Warm** lead.

The workflow creates a deal in HubSpot and adds a note with the enquiry details. It also logs the lead in Google Sheets and records the activity in Supabase. Gemini then drafts an email and Gmail sends it to a reviewer. If the reviewer rejects it, the workflow stops there.

If the same person submits the form again with the same email, the workflow marks the contact as a duplicate and skips scoring. One downside is that it can miss a new request from an existing customer.

## How I score leads

I wanted to be able to explain why a lead got a particular score. Gemini reads the enquiry and gives a reason for its choice. I use a fixed set of rules in JavaScript to turn that choice into points. The workflow records the budget separately, so a bigger budget alone won’t raise the score.

| What the lead wants | Points | Group | What happens next |
|---|---:|---|---|
| Ready to buy | 90 | Hot | Alert the sales team in Slack and draft an email |
| Comparing options | 70 | Warm | Draft an email suggesting a call |
| Looking for information | 50 | Nurture | Draft an email for review |
| Request is unclear | 40 | Nurture | Draft an email for review |
| Outside the services offered | 10 | Disqualified | Mark the deal as closed lost and skip outreach |

## Workflow diagram

```mermaid
flowchart TD
  A[Form or webhook] --> B{Details valid?}
  B -->|No| C[Log the issue and email the reviewer]
  B -->|Yes| D{Email already in HubSpot?}
  D -->|Yes| E[Mark as duplicate and stop]
  D -->|No| F[Gemini reads the enquiry]
  F -->|Success| H[Check the result and score the lead]
  F -->|Error| G[Set intent to unclear]
  G --> H
  H --> I[Save contact, deal and note in HubSpot]
  I --> J[Log in Google Sheets]
  J --> K[Record activity in Supabase]
  J --> L{Lead group}
  L -->|Hot| M[Notify sales in Slack]
  M --> N[Draft the first email]
  L -->|Warm or Nurture| N
  L -->|Disqualified| O[Stop]
  N --> P{Reviewer decision}
  P -->|Reject| Q[Stop]
  P -->|Approve or edit| R[Send the reviewed email]
  R -->|Hot| S[Three follow-ups]
  R -->|Warm or Nurture| T[Two follow-ups]
```

## What I tested

I used AI to help write [the test script](test.cjs). It runs the JavaScript from [the workflow](workflow.json) with sample data. You can run it from the project folder with Node.js.

```bash
node test.cjs
```

All seven sample cases passed. The first five check that each type of lead gets the expected score, group and HubSpot deal stage. The other two check what happens when the AI step fails or returns an unexpected result.

The script also checks that the connections point to nodes that exist. It runs offline, so it can’t tell you whether Gemini understood a real enquiry or whether Gmail delivered an email.

## Before using this with real leads

**Every scheduled follow-up waits just one minute in this demo.** That includes the steps labelled Day 2, Day 5 and Day 10. Only the first email goes through review. I’d change the timing and add checks for replies, opt-outs and duplicate sends before using it with customers.

If the first AI step fails, the workflow assigns 40 points and can still draft an email. The reviewer should check the original enquiry before approving it.

## Try it in n8n

Use a test workspace, sample leads and an inbox you control. The copy here has no saved credentials or test records. I also updated the field mappings so the form and webhook share the same enquiry fields, and corrected the HubSpot owner reference.

<details>
<summary>Setup steps and sample webhook request</summary>

1. Import [workflow.json](workflow.json) and leave it inactive while you set it up. Connect HubSpot, Google Sheets, Gmail, Gemini, Slack and Supabase. Choose a model in both Gemini nodes. If you use a separate error workflow, link it again.
2. In **route code**, replace `REPLACE_WITH_HUBSPOT_OWNER_ID` with your HubSpot owner ID. Check the contact fields `lead_source` and `lead_status`. Deals also use `lead_score` and `next_action`. Make sure the field values and the link between the deal and its note work in your account.
3. Check your HubSpot deal stages. This demo uses `qualifiedtobuy` for Hot, `appointmentscheduled` for Warm and Nurture, and `closedlost` for Disqualified. The appointment label doesn’t book a meeting.
4. Select a spreadsheet and tab in each Google Sheets node. Add these column headers and refresh the mappings.

   | Node | Headers in order |
   |---|---|
   | Validation_failed | full_name, email, company, requirements, budget, lead_source, received_at, phone, rejected_reason |
   | log new lead | timestamp, email, lead_source, outcome, contact_id, deal_id |

5. Create an `activity_log` table in Supabase. Use text for `email`, `event`, `lead_tier`, `intent` and `deal_id`. Use an integer for `lead_score`. Check that a test row appears because the workflow can continue even if this step fails.
6. Choose a private Slack channel and replace both reviewer addresses ending in `.invalid`. Use the n8n form or send a POST request to the webhook test URL with the example below. Replace the example email with your test inbox. Use a valid email format, a website containing `https` and a ten-digit phone number.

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

For a quick check, reject the first draft and confirm that the lead inbox gets no email. Then try the same email again to check the duplicate path. A short phone number should send the submission to the rejection log before it reaches HubSpot.

</details>
