export interface SampleRequest {
  id: string;
  title: string;
  scenario: string;
  sourceChannel: string;
  text: string;
}

/**
 * Clearly labelled illustrative sample requests for trying the intake flow.
 * These are fictional client messages authored for demonstration — not real client data.
 */
export const SAMPLE_REQUESTS: readonly SampleRequest[] = [
  {
    id: 'harbor-roasters-store',
    title: 'Specialty coffee storefront',
    scenario: 'Conflicting launch dates & scope creep',
    sourceChannel: 'Email',
    text: `Hi team, we're looking to refresh our online store for Harbor Roasters before our autumn subscription push. We're currently on Shopify and need product pages updated, faster mobile checkout, and a cleaner subscription frequency picker.

For this phase we definitely do not need a native mobile app — a responsive web storefront is enough. That said, our marketing lead mentioned wanting an iOS loyalty experience with restock push notifications, so let us know if that fits into the same build.

Timing: ideally live by the end of next month, though we're flexible about moving into Q1 if design polish needs extra time. We'll supply roasted-coffee photography, while copywriting is still undecided between our founder and your team. Send over a rough estimate when you can.`,
  },
  {
    id: 'fieldnote-onboarding',
    title: 'B2B product onboarding revamp',
    scenario: 'Missing budget, deadline & sign-off owner',
    sourceChannel: 'Slack message',
    text: `Hey! We want help simplifying the first-run onboarding inside Fieldnote (our project-tracking SaaS). New trial signups are dropping off during workspace setup.

What we're thinking:
- Cut the current 6-step wizard down to a short guided checklist.
- Add a read-only demo workspace so buyers can explore before inviting teammates.
- Surface basic analytics events so our growth team can track activation.
- Possibly explore SSO (Okta or Google Workspace) if it isn't too heavy for V1.

We already have Tailwind tokens and Figma components to share. One of our co-founders will review progress weekly, and we'll confirm the target launch date after we see your proposal.`,
  },
  {
    id: 'meridian-dental-booking',
    title: 'Clinic appointment request portal',
    scenario: 'Explicit exclusions & timezone ambiguity',
    sourceChannel: 'Project inquiry form',
    text: `Meridian Dental needs a lightweight web portal where patients can request hygiene or consultation appointments online.

Required for V1:
- Request form collecting preferred day, time window, and appointment type.
- Staff schedule view with pending requests and approve or reschedule actions.
- Email confirmation sent once reception approves a request.

Explicitly out of scope for V1:
- Do not include online payments or insurance verification.
- Email notifications only — no SMS reminders for now.
- No patient medical records stored inside this portal.

One detail to flag: we plan to open a second office in a different timezone later this year. Reception currently schedules strictly in EST, though our practice manager asked whether patients can see slots in their local timezone. Estimated budget is roughly $9,000 fixed price, with an optional monthly retainer later for maintenance.`,
  },
];
