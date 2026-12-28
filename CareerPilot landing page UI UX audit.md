# CareerPilot landing page UI/UX audit

Dec 28, 2026 · @zohaib

## Verdict

The page is clean and honest in places, but it is monotonous, hard to scan and undermines its own credibility. Fix trust first, then composition, then polish.

It is not all generic slop. The headline is specific, and the sample report shows real product logic. Keep both. The weakness is that nearly everything after the hero is the same thing: a bold heading, a grey paragraph and a pale bordered box.

| Area | Score out of 10 |
| --- | --- |
| Headline and core idea | 7 |
| Visual identity | 3 |
| Typography and hierarchy | 4 |
| Layout and page flow | 4 |
| Trust and consistency | 3 |
| Conversion | 4 |

These scores are design judgment, not user-test data.

**What was inspected**

- Your full-page desktop screenshot, about 1434 × 5193 px.
- The [GitHub repository](https://github.com/imzohaib-web/CareerPilot-AI). Its `main` and `dev` branches do not contain this landing page. `main` still has the older centred hero, six feature cards and a “Product demo coming soon” box.
- Not inspected: the running page. Hover, focus, tabs, accordions, mobile and tablet are therefore untested, and responsive findings below are predicted risks.

⚠️ Push the current landing code before redesigning, or the work may start from the wrong version.

## Visual system and identity

### 1. No ownable visual idea · High

- **Problem:** A black compass tile, off-white bands, white cards and a geometric sans could belong to any tool. Nothing says “career readiness” once the hero scrolls away.
- **Why it matters:** Visitors and recruiters will not remember it.
- **Fix:** Make the four-part weighted readiness bar the signature. Use it large in the hero, as progress through the workflow, and in the final CTA.
- **Outcome:** One recognisable object that also explains the product.

### 2. Cards inside cards everywhere · High

- **Problem:** Hero, workflow, fixes and mentor all use rounded, thin-bordered boxes, often nested two or three deep.
- **Why it matters:** Equal containers signal equal importance, so the eye has nowhere to land.
- **Fix:** Allow one framed product surface per section. Separate everything else with space, rules and type. Use two radii only: about 8 px for controls, 16 px for product frames.
- **Outcome:** The product visuals become the focal points.

### 3. Secondary text is too small · High

- **Problem:** Weights, row metadata, citations, chips and footer text look about 11–13 px in grey.
- **Why it matters:** The evidence that makes the product believable is the hardest to read. Sampled greys sit near or above 4.5:1, so size is the main fault.
- **Fix:** Use a fixed scale: 64 / 40 / 24 / 18 / 16 / 14 px. Nothing meaningful goes below 13 px.
- **Outcome:** Proof can be read at a glance.

### 4. Flat hierarchy below the hero · High

- **Problem:** Every section heading is about 30 px, left-aligned, with a grey intro under it.
- **Why it matters:** The core workflow looks as important as the FAQ.
- **Fix:** Give the workflow and the before/after proof a 40–44 px heading. Keep FAQ and data headings at 24–28 px.
- **Outcome:** A clear story with two peaks.

### 5. Colour carries no system · Medium

- **Problem:** The page is monochrome until green and amber appear as statuses, with no legend. The overall score 72 is amber while most pillars are green. Your repo still defines a violet brand colour that this page does not use.
- **Why it matters:** Readers cannot tell if amber means weak, pending or highlighted.
- **Fix:** Apply your Pine and Brass palette: pine for brand and actions, brass for “needs work”. Keep a separate success green only if it stays distinct from pine. Label every status in words.
- **Outcome:** Identity and meaning stay consistent from landing page to dashboard.

### 6. Mechanical spacing and alternating bands · Medium

- **Problem:** Similar tall padding and an off-white/white swap separate every section.
- **Why it matters:** The rhythm reads as stacked template blocks, about six screens long.
- **Fix:** Use an 8 px scale. Give 128 px around the two key sections and 72–80 px around support sections. Add one dark, full-width section for the before/after proof.
- **Outcome:** Pacing that shows what matters.

## Section by section

### 7. The resume rewrite invents facts · Critical

- **Problem:** The original bullet says REST APIs, Python and PostgreSQL. The “suggested rewrite” adds 6 endpoints, 1,200 users, pytest checks and a 410 ms to 85 ms gain. The same sample says indexing evidence is missing.
- **Why it matters:** It suggests the product writes false resume claims. It contradicts “No invented skills”.
- **Fix:** Show blanks such as “Built \[number\] FastAPI endpoints for \[number\] users, cutting p95 from \[before\] to \[after\]”. Label them “Fill in only what you measured”.
- **Outcome:** The strongest section builds trust instead of destroying it.

### 8. The sample scores look contradictory · Critical

- **Problem:** The hero shows 72. The workflow shows a “running” 54 with “+18 pts from verified tasks”, for the same person. It also says 60% to 75%, without the resulting score. The button simulates 3/3 while the pass mark is 2/3.
- **Why it matters:** You promise a transparent score, and visitors will think it is wrong.
- **Fix:** Label 54 as “after 3 of 4 pillars; the interview adds 18”. On passing the quiz, animate Roadmap 18 → 23 and the totals 54 → 59 and 72 → 77, using your rounding.
- **Outcome:** The score becomes a demonstration instead of a puzzle.

### 9. Hero: the report competes with the headline · High

- **Problem:** The card holds tabs, a score, a bar, weights, four accordions and a next step. The headline column floats beside it with large empty space above and below.
- **Why it matters:** A first-time visitor must study a dashboard before understanding the offer.
- **Fix:** Show only the score, the segmented bar, one opened gap and the next step. Move role tabs and other rows to the full sample. Widen the visual and align its top with the headline.
- **Outcome:** The value is clear in about five seconds.

### 10. Workflow: long list, small result · High

- **Problem:** Five tall text cards sit beside a short panel, leaving a large blank area below it. The panel shows a task name, not the output of the stage.
- **Why it matters:** This should be your visual story, but it reads as documentation.
- **Fix:** Use a compact stage rail and a large sticky panel that changes per stage: profile form, parsed PDF highlights, gap matrix, quiz, interview transcript. One sentence per stage.
- **Outcome:** Visitors see the product working.

### 11. Proof section: two equal boxes · Medium

- **Problem:** Resume and interview feedback get identical weight and layout. Changes inside the bullet are not highlighted. The interview story (a checkout API) does not match the student portal bullet.
- **Why it matters:** The reader has to find the difference and loses the single-candidate thread.
- **Fix:** Show an annotated resume diff first, full width. Then an interview answer with margin notes on Action and Result. Use the same project in both.
- **Outcome:** Specific feedback is visible, not just claimed.

### 12. Mentor: a static chat screenshot · Medium

- **Problem:** It shows one dense answer and refers to a “Capstone” bullet seen nowhere else.
- **Why it matters:** It looks like any chatbot.
- **Fix:** Shorten the answer to three ordered actions. Connect each citation chip to a highlighted line in the resume or gap list.
- **Outcome:** Grounding becomes the visible difference.

### 13. Data and FAQ repeat each other · Medium

- **Problem:** Camera handling appears in workflow, data table and FAQ. Scoring weights appear several times. Both sections use a narrow column with an empty right side.
- **Why it matters:** About two screens delay the final action.
- **Fix:** Merge into one compact two-column trust section: four data facts on one side, three questions on the other.
- **Outcome:** A shorter page with the same information.

### 14. Weak closing and footer · Medium

- **Problem:** The final CTA repeats the hero buttons in plain left-aligned text. The footer has no GitHub or builder link.
- **Why it matters:** The page fades out, and recruiters cannot inspect your work.
- **Fix:** Show an empty readiness bar waiting to be filled, one primary button, and “What you need: a PDF resume and a target role”. Add GitHub and your name to the footer.
- **Outcome:** A memorable ending that also serves your portfolio.

## UX, content and conversion

### 15. Developer language on a student page · High

- **Problem:** PyMuPDF, “server-validated”, `text-embedding-v3`, “Observed output”, “>= 2/3”, “->” and “Simulate 3/3 quiz pass”.
- **Why it matters:** It reads like a hackathon demo or test harness.
- **Fix:** Use “We read your PDF”, “Score 2 of 3 to verify”, “60% → 75%” and “Try passing the quiz”. Keep model names in the privacy page.
- **Outcome:** Sounds like a product for its users.

### 16. Sign-up cost is hidden · High

- **Problem:** “Analyze my resume” implies instant upload, but the closing text says an account is required.
- **Why it matters:** A surprise registration wall loses people.
- **Fix:** Add “Free account · PDF only” under the button, if both are true. Better, let visitors drop a PDF first and register to see results.
- **Outcome:** Fewer abandoned starts.

### 17. One sample, three names · Medium

- **Problem:** “See a sample report”, “Open full interactive sample” and “full sample dashboard”.
- **Why it matters:** Visitors may think these are different places.
- **Fix:** Use “See a sample report” everywhere.
- **Outcome:** A predictable path.

### 18. Navigation does not orient · Medium

- **Problem:** “Sample report” looks active while the page is at the top. It is unclear whether nav items scroll or open pages.
- **Why it matters:** A false location cue causes hesitation.
- **Fix:** Underline only the section in view. Keep the header and primary button sticky.
- **Outcome:** Visitors always know where they are.

### 19. Explanations are wordy and self-justifying · Medium

- **Problem:** Intros such as “Every step carries your context forward” describe the system instead of the gain. “Specific fixes, not vague encouragement” claims what the example should show.
- **Why it matters:** People skim and skip them.
- **Fix:** Use the copy below.
- **Outcome:** Headings alone tell the story.

| Place | Proposed copy |
| --- | --- |
| Hero headline | Keep: Know what’s missing before the interviewer does. |
| Hero subtext | Upload your resume and choose a role. See your readiness score, your gaps and what to do next. |
| Workflow | From one PDF to a plan you can act on |
| Proof | See exactly what to rewrite |
| Mentor | Ask what to fix first |
| Trust | What happens to your resume |
| Final CTA | Find your first gap |

### 20. No outside proof · Medium

- **Problem:** There are no users, results, builder identity or project context.
- **Why it matters:** Visitors are asked to upload personal data to an unknown service.
- **Fix:** Add only true proof: who built it, the Alibaba Cloud AI Hackathon context if accurate, the GitHub link, and real tester quotes once you have them. Invent none.
- **Outcome:** Credibility for students and recruiters.

## Responsiveness and accessibility

These are risks read from the desktop layout. Test them at 375, 768, 1024 and 1440 px.

### 21. Mobile hero will push the product far down · High

- **Problem:** Stacked headline, text, buttons and the full report card will be very tall.
- **Why it matters:** Phone visitors may never reach the proof.
- **Fix:** Headline at 36–40 px, full-width primary button, then a reduced card with score, bar and one gap. Role tabs move to the sample.
- **Outcome:** Offer and proof within about two swipes.

### 22. Workflow cannot simply stack · High

- **Problem:** Tapping a stage in a five-card list could change a panel below the screen.
- **Why it matters:** The tap appears to do nothing.
- **Fix:** On mobile, show each stage’s visual directly under its heading. On tablet, use a horizontal stage rail above the panel.
- **Outcome:** Cause and effect stay visible.

### 23. Tablet columns will be cramped · Medium

- **Problem:** Two-column hero and proof layouts leave little width for small report text near 768 px.
- **Why it matters:** Rows wrap badly.
- **Fix:** Stack below 1024 px and cap text at about 65 characters a line.
- **Outcome:** A deliberate tablet layout.

### 24. Controls and states need verification · Medium

- **Problem:** Tabs, report rows and footer links look small. Status relies partly on colour.
- **Why it matters:** Touch, keyboard and colour-blind users may miss actions or meaning.
- **Fix:** 44 px touch targets, visible focus, real tab and accordion semantics, status words beside dots, a menu for nav links on mobile, and reduced-motion support.
- **Outcome:** Usable by more people and safer to demo.

## Redesign blueprint

Tell one candidate’s story in six blocks, and make the readiness bar fill as it goes.

| Order | Block | Its job | Main visual |
| --- | --- | --- | --- |
| 1 | Hero | State the offer | Large score, segmented bar, one gap |
| 2 | Workflow | Show how it works | Sticky product panel with five states |
| 3 | Proof (dark) | Show the quality of feedback | Annotated resume diff and interview answer |
| 4 | Mentor | Show grounding | Answer linked to its evidence |
| 5 | Trust and questions | Remove doubts | Compact data facts and three questions |
| 6 | Final CTA | Start | Empty readiness bar and one button |

Borrow principles from the benchmarks, not their look:

- **Linear:** large, real product surfaces with very little surrounding copy.
- **Stripe:** visuals that change as they explain a process.
- **Vercel:** a strict type scale, grid and restraint.
- **Raycast:** let visitors try one interaction early.

## Prioritized roadmap

Do phases 1 and 2 before any visual polish.

| Phase | Type | Work (issue numbers) | Done when |
| --- | --- | --- | --- |
| 1. Trust | Critical fix | 7, 8, 15, 16, 17 | No invented claims, scores reconcile, no jargon |
| 2. Story and layout | Critical fix | 9, 10, 13, 19, 21, 22 | A new visitor can explain the product after the first two blocks |
| 3. Design system | Redesign | 1–5 | One type scale, palette, two radii, signature bar |
| 4. Proof and ending | Redesign | 11, 12, 14, 20 | Same candidate throughout, real proof only |
| 5. Polish | Visual polish | 6, 18, 23, 24 and motion | Passes the four widths, keyboard and reduced motion |

Keep all current functionality: resume upload, role choice, sample report, quiz verification, mock interview, mentor and data disclosures.

Test phase 2 by showing the first two blocks to five students for a few seconds. Ask what the product does and what they would click.
