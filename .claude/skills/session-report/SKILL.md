---
name: session-report
description: Build and save a Council session report from the current conversation using the session-report template. Use at the end of a meeting or any time to capture progress.
argument-hint: "[slug]"
---

# session-report

## Purpose
Capture the session faithfully: topic, participants, questions, answers, evaluations, challenges, conclusions, unresolved issues, proposed knowledge updates, action items and evidence index.

## Inputs
- `$ARGUMENTS` (optional): a slug for the filename (kebab-case, e.g. `stock-transfer-audit`). If empty, derive it from the session topic.

## Preconditions
- `sessions/templates/session-report.md` exists (Read it first and follow its structure).
- There is conversation content to summarize.

## Workflow
1. Read `sessions/templates/session-report.md`.
2. Review the conversation and gather: topic and goal; participants (specialist agents dispatched, plus Chairman and user); questions asked (with category/difficulty); user answers summarized faithfully (no embellishment); evaluations (rubric scores and verdict labels); challenges and counter-arguments with verdicts; conclusions; unresolved issues and open contradictions.
3. Knowledge: list proposed updates with existing PEND IDs (link `knowledge/pending/PEND-NNNN-...`). If new candidates exist without proposals, ASK the user before creating pending files (consent required); then create them following `/contribute` rules.
4. Action items: table with action, owner (user / agent role), priority (High/Med/Low).
5. Evidence index: all `path:line` references used, grouped by repo (docs/BE/FE/Mobile) and by knowledge file.
6. Redact secret-looking strings (tokens, keys, passwords, connection strings, JWTs) -> `[REDACTED]`.
7. Determine path: `sessions/YYYY/YYYY-MM-DD-<slug>.md` using today's date. Create `sessions/YYYY/` if missing (Glob to check). If the file exists, append `-2`, `-3`, ... before `.md`. Never overwrite.
8. Write the file (LF endings) and show the final path to the user.

## Output format
Follow the template's sections. Typical skeleton:
```
# Session: <topic>
Date | Participants | Scope
## Summary
## Questions & answers
## Evaluations
## Challenges
## Conclusions
## Unresolved issues
## Proposed knowledge updates (PEND IDs)
## Action items (owner / priority)
## Evidence index
```
Chat reply (Vietnamese): short summary + `Da luu: sessions/YYYY/YYYY-MM-DD-<slug>.md`.

## Rules / guardrails
- Write only to `sessions/` (and `knowledge/pending/` with consent). Never write to confirmed/decisions/assumptions/contradictions/INDEX without explicit approval.
- Read-only on IKiot. No secrets. No fabricated content: if something was not discussed, omit it or write "N/A".
- Keep user answers faithful and separate from verified facts; label AS-IS vs TO-BE; mark unverified claims as such.
- Cite `path:line` for every technical assertion.

## Next steps
`/contribute` for pending items the user wants to approve; `/verify-knowledge` periodically; `/start-council` for the next session.
