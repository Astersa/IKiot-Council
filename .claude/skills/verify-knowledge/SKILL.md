---
name: verify-knowledge
description: Re-verify knowledge entries against current IKiot code and docs, detect outdated or broken evidence, and write a verification report. Use periodically or after IKiot changes.
argument-hint: "[folder, entry ID, or leave empty for all]"
---

# verify-knowledge

## Purpose
Keep Council knowledge honest. Re-check every entry's evidence against the current source and report drift, without modifying confirmed entries automatically.

## Inputs
- `$ARGUMENTS` (optional): a subset - a folder (`confirmed/business`, `decisions`, `pending`), or IDs (`BIZ-0003 TECH-0007`). Empty = all entries.

## Preconditions
- `knowledge/` exists; `IKiot/` present (4 subdirs) else tell the user to run `scripts/start.sh --check`.
- IKiot read-only. Git usage limited to read-only commands.

## Workflow
1. Enumerate entries with Glob: `knowledge/confirmed/**/*.md`, `knowledge/decisions/*.md`, `knowledge/assumptions/*.md`, `knowledge/contradictions/*.md`, `knowledge/pending/*.md` (filtered by `$ARGUMENTS`). Skip TEMPLATE/README files.
2. For each entry, Read it and extract frontmatter (`id`, `status`, `last_verified`, `related_files`) and the Evidence section.
3. Check `related_files` exist (Glob). Missing -> Broken evidence.
4. Re-check evidence: Grep for cited symbols, Read cited `path:line` ranges and compare with the described behavior.
5. Detect change: `git -C IKiot/<repo> log --since=<last_verified> --oneline -- <path>` (read-only). Changes in cited files raise suspicion; re-read the current code to compare.
6. Detect issues: outdated knowledge, business rules no longer true, changed source, contradictions between docs, entries lacking evidence, duplicate/overlapping entries, assumptions that code now confirms or refutes.
7. For heavy or cross-domain entries, dispatch the relevant specialist(s) in parallel (Agent, `subagent_type` = agent name) with the entry and file scope; batch to avoid overload.
8. Assign each entry one result: **Still valid / Outdated / Broken evidence / Contradicted / Unverifiable**.
9. Write the report to `sessions/YYYY/YYYY-MM-DD-verify-knowledge.md` (create year folder if needed; if file exists append `-2`, `-3`).
10. For entries needing change, propose pending proposals in `knowledge/pending/` (next PEND number) describing the update (new `last_verified`, status change, text fix); ask the user which to create if there are many.
11. Ask the user to approve changes (e.g. "approve PEND-NNNN"); do not touch confirmed entries.

## Output format
Report file and chat summary (Vietnamese):
```
# Verify knowledge - YYYY-MM-DD
Pham vi: ... | Tong: N | Con dung: a | Loi thoi: b | Hong bang chung: c | Mau thuan: d | Khong xac minh: e
| ID | Tieu de | Ket qua | Bang chung (path:line) | Thay doi git | De xuat |
|---|---|---|---|---|---|
## Chi tiet theo muc
## De xuat cap nhat (PEND-...)
## Cau hoi cho nguoi dung
```

## Rules / guardrails
- Do NOT modify confirmed/decision/assumption/contradiction entries or `INDEX.md` automatically, including `last_verified`; propose via pending and wait for explicit approval.
- Writes allowed: `sessions/` (report) and `knowledge/pending/` only.
- IKiot read-only; no secrets read or printed; `.env.example` fine.
- Evidence must be cited `path:line`; "Unverifiable" if no evidence can be found - never guess.
- Docs-vs-code conflict -> report as Contradicted, record both sides, do not choose.

## Next steps
`/contribute` to approve/reject the update proposals; `/start-council` to investigate drifted areas; `/session-report` if run inside a larger session.
