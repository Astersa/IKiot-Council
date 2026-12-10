---
name: challenge
description: Critique a design, decision or answer - steelman first, then challenge with concrete evidence-backed scenarios and give a verdict. Use to stress-test an approach before accepting it.
argument-hint: "<design, decision or claim to challenge>"
---

# challenge

## Purpose
Stress-test a design, architecture decision, implementation choice or user answer. Be rigorous, not contrarian: every challenge must rest on evidence or be explicitly labeled a hypothesis.

## Inputs
- `$ARGUMENTS`: the subject (e.g. "soft-delete via status flag for products", "DEC-0003", "my answer about stock reservation"). If empty, ask what to challenge. If it references a knowledge ID, read that entry.

## Preconditions
- `IKiot/` present; read-only.
- The subject is clearly stated; if ambiguous, ask <=3 clarifying questions first.

## Workflow
1. Restate the subject and mark AS-IS (in code) vs TO-BE (proposed/desired).
2. Gather evidence: Grep/Read the relevant code, schema, migrations, docs, and related confirmed knowledge/decisions (`knowledge/INDEX.md`).
3. Select 2-3 challengers by relevance (Agent tool, `subagent_type` = agent name, parallel), e.g. solution-architect + security-engineer + database-architect, or backend-engineer + qa-engineer for concurrency. Give each a precise scope and ask for the unified output format.
4. Steelman: state the strongest version of the subject and the conditions under which it is right (reasons, trade-offs it handles well).
5. Challenge with concrete scenarios, each tagged `[Evidence path:line]` or `[Hypothesis]`:
   - failure modes (partial failure, retries, idempotency)
   - concurrency (races, lost updates, double spend of stock)
   - tenant leakage (missing tenant filter, shared cache keys, cross-tenant joins)
   - scale (N+1, large tenants, hot rows, migrations on big tables)
   - ops (deploy, rollback, observability, backup/restore)
   - business edge cases and offline/mobile sync
6. Weigh: severity x likelihood x evidence strength; drop weak or purely rhetorical points.
7. Verdict: one of **Holds / Holds with conditions / Does not hold / Insufficient evidence**, with the conditions or what would change the verdict (specific tests, queries, docs, or answers needed).
8. Ask the user <=3 questions that would resolve the open points.

## Output format (Vietnamese)
```
## Phan bien: <subject>
**Steelman**: ...
**Thach thuc**
| # | Kich ban | Loai | Bang chung / Gia thuyet | Muc do |
|---|---|---|---|---|
**Ket luan**: <Holds | Holds with conditions | Does not hold | Insufficient evidence>
**Dieu kien / dieu gi se thay doi ket luan**: ...
**Cau hoi**: ...
```

## Rules / guardrails
- Steelman BEFORE challenging; no contrarianism without basis; label hypotheses clearly and do not present them as facts.
- Docs-vs-code conflicts are recorded as contradictions, not resolved by picking a side; propose via `/contribute`.
- Read-only on IKiot; write only to `sessions/` and `knowledge/pending/` (with user consent). No secrets.
- Cite `path:line`; do not invent business rules.
- The Chairman does not default to agreeing with the user - if the user pushes back, require new evidence, not repetition.

## Next steps
`/contribute` to record a decision, assumption or contradiction; `/generate-questions` to probe uncovered areas; `/session-report` to save the debate.
