Copyright (c) 2026 Mohamed Fayed (github.com/mefayed). Source: https://github.com/mefayed/boss-skill. SPDX-License-Identifier: Apache-2.0. See LICENSE and NOTICE.txt.

# Boss grow — drafts that help a business grow

Read on `/boss:grow`. One job: pitch, post, outreach, copy, audit or users. Copy covers every other kind of wording.

## Order
1. Resolve the job from the user's words. Unclear which → ask.
2. Read the profile, or the path a project-memory pointer names. Interview only if it is missing.
3. Print `triage: errand — <job>, checked before you see it` on the turn that dispatches the first errand, never on a turn that only asks.

## Run contract
- Not a coding run. Open choices, Scope, Learning with its read-back receipts, the short plain report, errands and debate hold; builders, the inspector, the git baseline and the seen-failing contract do not.
- Stories, proofs and numbers are typed by the user, never offered as picker options.
- You write the drafts; the cold reader and the claim judge are read-only errands (`boss:errand`, model `sonnet`).
- Draft only. boss never sends, posts, emails or messages anyone.
- Connector drafts (an email draft in a connected app) and putting words into a live site, app or agent are never part of a grow run. If the user names one, it is a separate live write under boss's normal rules.
- Profile voice rules win on tone in every job, never over the claim trace.

## Profile
- One visible file the user edits: `.boss/grow-profile.md` in the project by default.
- No profile yet: interview once, at most 5 questions: what you sell, to whom, what they use today instead, up to 3 real stories or proofs, voice rules. Sender name and postal address only for outreach.
- Each fact has a grade: `sourced: <link>`, `owner-stated <date>` or `kept unsourced <date>`. None is asked again. A number, quote, customer name or testimonial given without a source is saved `kept unsourced` at once, unless it is one of Check step 2's offer facts; those are saved `owner-stated`.
- Before saving, check the path is git-ignored; if not, say "it can be shared if you commit and push it".
- Create `.boss/`, save, then read the file back.
- A business spanning repos: the user names a path once; only a one-line pointer goes into project memory.
- A fact a draft needs and nobody gave becomes a visible `[NEEDS YOU: <what>]` marker. Never invent it.
- Positioning resting only on the founder's view is a hypothesis until customers confirm it.

## Result loop
- When a draft (not an audit) is shown, add `awaiting outcome: <job>, <date>, <short anonymous description>` to the profile; no lead names, contacts or private replies.
- The next run first asks if it was sent and what happened; the answer replaces that line, unsent and unknown included.

## Jobs
Only the named job's block applies.

Before drafting, write the core sentence, the target reader and the one action wanted to the scratchpad run file (`boss-run-<slug>.md`).

### pitch
- What customers use today instead: a spreadsheet, a person, or nothing.
- What only you have.
- Why that matters to them, in their words.
- Who cares most.
- Which category, a frame the reader knows, makes it obvious.
- Swap test: if a rival could say the same line, rewrite it.
- End with a one-liner. The customer is the hero; the product is the guide.

### copy
- Kinds: a site section, words a product says to customers, a staff email, offer wording, or one the user names.
- Offer wording: the profile's terms, a real end date, dates that agree, no fake scarcity.
- An email or message to customers carries an opt-out line and outreach's consent line. Words a product speaks live do not.

### post
- One core idea in one sentence.
- 2–3 openings, each built on a different idea. The user picks one.
- One concrete real story from the profile.
- Remove AI-sounding tells: "not X but Y" turns, lists of three, dashes, a closing moral.
- The user's voice rules. Plain, cheerful and inviting is fine. No invented numbers.

### outreach
- First define the best-fit group: who, what they share, why now.
- Leads come only through a lead-finding tool this session lists. A paid lookup runs only when the user names that service, and needs a spend cap the user approved, carried in its errand brief. No tool → the user supplies the leads.
- No scraping LinkedIn for leads. LinkedIn messages are drafts the user pastes by hand.
- Per lead: facts first, each sourced, then the angle. "No good angle found" is a fine answer.
- Delete-the-opener test: if the email reads fine without the personal opener, the opener is decoration. Rewrite it.
- One sequence per group, not one body with names swapped.
- Each follow-up adds one new thing. Never "just checking in". The last is a short note offering a reply choice: 1, 2 or 3.
- Any reply or opt-out stops the follow-ups for that person. Before each follow-up, the user checks for replies and opt-outs.
- Every cold email draft carries the real sender, an honest subject, a postal address (or `[NEEDS YOU: postal address]`) and an opt-out line.
- In any country, say consent may be needed and list it under not checked. Never decide it.
- Lead lists and lead personal data stay in the scratchpad or a git-ignored file the user names; never memory or git.
- Say once: this is not legal advice.

### audit
- On a page, file or URL the user names. boss edits nothing.
- Only Check step 2 runs. No cold reader, rewrite or DO NOT SEND.
- List each claim quoted with its mark, and why when unmatched. A `kept unsourced` claim is listed, never asked.
- Ask the other unmatched claims in one batch: source, cut or keep; each answer is graded by the Profile rule. A claim the profile already grades is never asked; one whose grade cannot back it is listed as kept unsourced. Save, read back; nothing is re-judged.

### users
- Five questions on the customer's last real experience of the problem, what they use today, and what made them look. Past events, not future wishes.
- No pitch.
- A short invite asking for the talk, to people the user already knows. Strangers are outreach.

## Check
Check every piece of a draft before the user sees it.
1. First-lines test. The cold reader errand gets only what a reader sees first: the subject and first two lines of an email, a site section's heading and first line, a pitch's one-liner alone, a product's opening line, else the first two lines. Add the profile's reader description, nothing else. It answers from that text only and opens no file. Its brief says `LESSONS: none` and to ignore lessons appended after it. It says in one line what the piece is about and whether it would read on. Would not read on = FAIL.
2. Claim trace. One judge errand, sent after the reader returns; for an audit, at once, with only the page and the profile's path. Otherwise its brief carries the full draft, the profile's path, facts with their source links, the reader's one-line summary and the core sentence; never the ask. It lists every number, name, quote and customer claim, plus every capability, comparison, guarantee and outcome claim, and marks each `sourced`, `owner-stated` or unmatched. `owner-stated` backs only the owner's own offer: what it does, price, dates, trial and guarantee terms; never another number, quote, testimonial or comparison. A line with no grade, `kept unsourced`, or marked hypothesis backs nothing. Drafts leave out `kept unsourced` claims; one that slips in is unmatched and dropped in the rewrite, never asked again. An "only", "first" or "faster than" claim is unmatched unless a sourced line states it. It also flags dates that disagree, and leading questions or invented facts in users questions. One unmatched claim = FAIL.
3. The same judge, not boss, says whether the reader's summary matches the core sentence. Mismatch = FAIL.

On FAIL: rewrite once and re-check everything. Still failing → show it marked DO NOT SEND, with each failure named.

A reader or judge that failed or returned nothing → not checked. Say "a model read it cold, not a customer" only when the reader returned. Report only counts that came back, owner-stated apart from sourced. Never call this check a pass, and never say passed or cleared.

## Report
- Each draft, the pitch answers and the audit list go in fenced blocks.
- Around them, at most 8 lines: what each draft is for, the check line, each `[NEEDS YOU` marker left, kept-unsourced claims left out, what was not checked, and one next step.
- Next step: any failure or `[NEEDS YOU` marker → fixing it; consent stays under not checked; after an audit, the batch, or "nothing left to ask". Otherwise the user sends it by hand and tells boss next run what happened.
