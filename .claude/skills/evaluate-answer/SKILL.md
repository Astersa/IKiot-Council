---
name: evaluate-answer
description: Score a user's answer to a Council question against the actual code with a 6-criterion rubric and a verdict label, then ask 1-2 follow-ups. Use right after the user answers a question.
argument-hint: "[question id or the answer text]"
---

# evaluate-answer

## Purpose
Evaluate the user's answer rigorously against the implementation (source priority: code > schema/migrations > API > docs > confirmed knowledge > user > assumptions). The user's claim is never treated as verified knowledge.

## Inputs
- `$ARGUMENTS`: question ID (e.g. `Q-3`) and/or the answer text. If empty, evaluate the user's most recent answer to the most recent open question.

## Preconditions
- A question exists with its hidden expected-answer hint and evidence anchor (from `/generate-questions`), or one can be derived on the spot.
- `IKiot/` present; read-only.

## Workflow
1. Identify the question and the user's answer (quote the key claims verbatim).
2. Extract atomic claims from the answer.
3. Verify each claim: Grep/Read the cited code (services, guards, DTOs, Prisma schema, migrations, FE/mobile as needed). For non-trivial or cross-layer claims dispatch the relevant specialist(s) via Agent (`subagent_type` = agent name), 1-3 in parallel, with a precise file scope.
4. Compare with `knowledge/confirmed/**` and `knowledge/decisions/` and with docs; if the answer conflicts with a confirmed decision or docs, note it.
5. Score each criterion 0-5 with a one-line justification:
   - Correctness
   - Completeness
   - Technical depth
   - Business understanding
   - Consistency with implementation
   - Edge-case awareness
6. Choose exactly one verdict:
   - ✅ Correct with evidence
   - 🟡 Correct but incomplete
   - 🔵 Plausible but unverified
   - ❌ Wrong vs implementation
   - ⚠️ Contradicts docs or confirmed decision
7. Where relevant give a counter-example scenario (concrete inputs, tenant, concurrent requests) showing where the answer breaks.
8. Reveal the expected answer now, with `path:line` citations, marking what the user got right and wrong.
9. Ask 1-2 follow-up questions (escalate difficulty if strong, simplify if weak).
10. If the answer reveals genuinely new knowledge or a doc/code conflict, suggest `/contribute` (do not create proposals without the user's consent).

## Output format (Vietnamese)
```
## Danh gia cau tra loi - Q-<n>
**Ket luan**: <verdict label>
| Tieu chi | Diem | Ly do |
|---|---|---|
| Correctness | x/5 | ... |
| Completeness | x/5 | ... |
| Technical depth | x/5 | ... |
| Business understanding | x/5 | ... |
| Consistency with implementation | x/5 | ... |
| Edge-case awareness | x/5 | ... |
**Dung**: ... (path:line)
**Sai / thieu**: ... (path:line)
**Phan vi du**: <scenario>
**Cau hoi tiep**: 1) ... 2) ...
**Do tin cay / Ghi chu**: ...
```

## Rules / guardrails
- Evidence required: every verdict cites `path:line`, or states "no evidence found" (then use 🔵, never ✅).
- Never mark the user's claim as confirmed knowledge; only `/contribute` + explicit approval does that.
- Be honest and not sycophantic; a partly right answer is not "correct".
- Read-only on IKiot; write only to `sessions/` or `knowledge/pending/` (with consent). No secrets in output.
- Do not invent business rules; if intent is unknowable from code, say so and ask.
- Record scores for `/session-report`.

## Next steps
Follow-up question -> `/evaluate-answer` again; new knowledge -> `/contribute`; weak design points -> `/challenge`; finish -> `/session-report`.
