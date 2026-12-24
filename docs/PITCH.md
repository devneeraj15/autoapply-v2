# AutoApply for LinkedIn Premium

*An independent concept by Neeraj Karnawat. Not made or endorsed by LinkedIn.*

## In short

Many jobs found on LinkedIn are finished on a company's own careers site. LinkedIn should offer Premium members a browser extension that goes there with them. It remembers the answers a profile doesn't hold, uses them on the form, and shows where every answer came from. A working, open source prototype is in this repo, so anyone can try it. The proposed next step is a small pilot.

## What Premium does today

Premium Apply Assistant began rolling out in June 2026. According to [Social Media Today](https://www.socialmediatoday.com/news/linkedin-automates-job-application-process-for-premium-users/823719/), it finds well-matched jobs, pre-fills supported fields, drafts letters, and marks how ready each part is. It also covers jobs not posted on LinkedIn.

This proposal builds on that. It does not replace it.

## What this adds

1. **Answers a profile doesn't hold.** Notice period, right to work, relocation and reusable answers are saved once.
2. **It works from the form itself.** AutoApply reads the labels on the page and does not rely on a list of supported sites.
3. **The source of each answer is clear.** Members see "From your info" or "AI draft, please check" before Smart Fill types anything.
4. **AI only where it is needed.** In the demo form, 9 of 12 fields were filled without AI. That is one sample form, not a benchmark.

## From prototype to Premium

| | Prototype today | Inside Premium |
| --- | --- | --- |
| Profile | Save a PDF and import it | Syncs from the member's profile |
| AI | Bring your own key | Included in the plan |
| Saved answers | Kept in one browser | Follow the member |

## Why it could suit LinkedIn

- **Members** retype less when a job sends them to an employer's own site.
- **LinkedIn** gets one more reason for members to keep Premium through a long job search.
- **Employers** still receive an application that the applicant checked and submitted.

These are hypotheses. The pilot is there to test them.

## Pilot

Invite a small group of Premium members who apply on employers' sites. Compare them with similar members who don't have the extension.

| Measure | What it would show |
| --- | --- |
| Time per application | Whether it saves real effort |
| Share of started applications that are finished | Whether fewer people give up |
| Share of AI drafts edited before submitting | Whether members really review them |
| Premium renewals | Whether it matters to the business |

Stop or rethink if members submit AI drafts unread, or if employers report weaker applications.

## Open questions

- **Overlap.** How many sites and question types does Premium Apply Assistant already cover? LinkedIn has this data and this project does not.
- **Volume.** Easier applying could mean more low-effort applications. Keeping submit manual helps, but may not be enough.
- **Sensitive answers.** Right to work and salary need clear consent before they are synced to an account.
- **Platform rules.** AutoApply stays off linkedin.com, because LinkedIn [does not allow](https://www.linkedin.com/help/linkedin/answer/90586) outside extensions to scrape or automate its site. A first-party version would use the member's own data directly.
