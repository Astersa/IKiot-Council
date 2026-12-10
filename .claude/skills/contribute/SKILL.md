---
name: contribute
description: Run the 7-step knowledge contribution process - collect, scope, verify, critique, classify, write a pending proposal, and promote only on explicit user approval. Also handles "approve PEND-NNNN" and "reject PEND-NNNN".
argument-hint: "[contribution text | approve PEND-NNNN | reject PEND-NNNN <reason>]"
---

# contribute

## Purpose
Turn a user contribution (business rule, technical fact, decision, assumption, contradiction) into governed knowledge. Nothing is promoted without explicit user approval - even a "Confirmed" classification.

## Inputs
- `$ARGUMENTS`: the contribution text, OR `approve PEND-NNNN`, OR `reject PEND-NNNN <reason>`. If empty, ask for the contribution.

## Preconditions
- `knowledge/TEMPLATE.md`, `sessions/templates/knowledge-proposal.md`, `knowledge/INDEX.md` exist.
- `IKiot/` present for verification; read-only.

## Workflow (submission)
1. **Collect**: record the contribution verbatim plus context (where it came from, which flow). Ask <=3 clarifying questions if vague; wait for answers.
2. **Impact scope**: list affected modules, files, flows and existing knowledge IDs (Grep `knowledge/` and `INDEX.md`; Glob code).
3. **Consistency check**: Grep/Read code (priority 1), Prisma schema/migrations (2), API (3), docs (4), then existing knowledge. Cite `path:line` for support and conflicts.
4. **Agent critique**: dispatch 2-3 relevant agents in parallel (Agent tool, `subagent_type` = agent name) to critique the claim against their scope; collect their findings.
5. **Classify** into exactly one:
   - Confirmed - code/docs evidence fully supports it
   - Pending verification - plausible, evidence incomplete
   - Assumption - user belief or intent, no evidence either way
   - Contradiction - code/docs/knowledge conflict (record both sides, pick none)
6. **Write the proposal** to `knowledge/pending/PEND-NNNN-<slug>.md` using `sessions/templates/knowledge-proposal.md`. NNNN = highest existing PEND number + 1 (Glob). Include frontmatter: `id`, `title`, `category`, `status: pending`, `created`, `last_verified`, `related_files`, `related_decisions`, `source`, `proposed_category`, `proposed_status`, `classification`, plus sections Description / Evidence / Notes and an agent review summary.
7. **Show summary and wait**: classification, evidence, agent opinions, the proposed destination folder/ID prefix. Ask the user to approve or reject.

## Workflow (approval / rejection)
- Only on an explicit user message such as "approve PEND-0007":
  1. Read the pending file; re-verify the evidence quickly.
  2. Create the final entry in the right folder: `knowledge/confirmed/{business,technical,architecture}/`, `knowledge/decisions/`, `knowledge/assumptions/`, or `knowledge/contradictions/`, with a new ID (BIZ/TECH/ARCH/DEC/ASM/CON + 4 digits = highest existing in that prefix + 1, via Glob), `status` set, `last_verified` = today.
  3. Update `knowledge/INDEX.md` (add row in the right table).
  4. Mark the pending file `status: approved -> <new ID>` (delete only if the user asks).
- "reject PEND-NNNN <reason>": set the pending file `status: rejected` with the reason; touch nothing else.

## Output format (Vietnamese)
```
## De xuat tri thuc PEND-NNNN
**Phan loai**: <Confirmed | Pending verification | Assumption | Contradiction>
**Noi dung**: ...  **Pham vi anh huong**: ...
**Bang chung**: path:line ...
**Y kien agent**: ...
**De xuat luu vao**: <folder / prefix>
Vui long tra loi "approve PEND-NNNN" hoac "reject PEND-NNNN <ly do>".
```

## Rules / guardrails
- NEVER auto-promote. No writes to confirmed/decisions/assumptions/contradictions/INDEX without explicit approval.
- Pending proposals may be written without approval; tell the user the file path.
- Never read/store secrets. Read-only on IKiot. Never invent facts; the user's claim stays unverified until evidence exists.
- Docs-vs-code conflict -> Contradiction, record both sides.

## Next steps
`/verify-knowledge` periodically; `/session-report` to log the contribution; `/generate-questions` to probe related gaps.
