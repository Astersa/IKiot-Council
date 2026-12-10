# IKiot-Council

## Mục tiêu

IKiot-Council là một "Hội đồng kỹ sư AI" chạy hoàn toàn cục bộ trong terminal thông qua Claude Code CLI, dùng subscription Claude của bạn (không cần Anthropic API key). Hội đồng review và phản biện dự án IKiot: đặt câu hỏi, đánh giá câu trả lời, phát hiện mâu thuẫn giữa code và docs, và tích lũy tri thức có kiểm duyệt. Không có web app, server hay database.

## Cấu trúc repository

```
IKiot-Council/
├── CLAUDE.md               # hướng dẫn cho Chairman (phiên chính)
├── .claude/
│   ├── agents/             # 10 agent (chairman, business-analyst, ...)
│   ├── skills/             # slash commands
│   ├── hooks/guard.mjs     # hook chặn ghi/đọc nguy hiểm
│   └── settings.json       # permissions allow/ask/deny
├── scripts/
│   ├── start.sh
│   └── update-repos.sh
├── knowledge/
│   ├── INDEX.md  TEMPLATE.md
│   ├── confirmed/{business,technical,architecture}/
│   ├── decisions/  assumptions/  contradictions/  pending/
├── sessions/
│   ├── templates/          # session-report.md, knowledge-proposal.md
│   └── YYYY/               # báo cáo buổi họp
└── IKiot/                  # (bạn đặt vào, bị git ignore)
    ├── docs/
    ├── IKiot-BE/           # NestJS + Prisma + PostgreSQL
    ├── IKiot-FE/           # Next.js
    └── IKiot-Mobile/       # Flutter
```

## Yêu cầu môi trường

- Windows, macOS hoặc Linux.
- Git. Trên Windows cần Git Bash (đi kèm Git for Windows) để chạy `scripts/*.sh`.
- Node.js (chỉ để chạy hook `guard.mjs`; phải có trong PATH).
- Claude Code CLI.
- Subscription Claude Pro, Max, Team hoặc Enterprise.

## Cài đặt Claude Code CLI

- macOS/Linux: `curl -fsSL https://claude.ai/install.sh | bash`
- Windows (PowerShell): `irm https://claude.ai/install.ps1 | iex`
- Hoặc qua npm: `npm install -g @anthropic-ai/claude-code`

Kiểm tra:

```bash
claude --version
```

## Đăng nhập bằng subscription

1. Chạy `claude`, chọn đăng nhập bằng tài khoản Claude (hoặc gõ `/login` trong phiên).
2. Đảm bảo biến môi trường `ANTHROPIC_API_KEY` KHÔNG được đặt, nếu không Claude Code sẽ tính phí qua API thay vì subscription.
3. Gõ `/status` để kiểm tra phương thức xác thực đang dùng.

## Chuẩn bị folder IKiot

Đặt project tại `IKiot-Council/IKiot` và đổi tên các thư mục con:

| Tên cũ | Tên mới |
|---|---|
| `Ikiot_BE` | `IKiot-BE` |
| `iKiotMS-FE` | `IKiot-FE` |
| `IKiot-MOBILE` | `IKiot-Mobile` |

Lưu ý Windows: đổi tên chỉ khác hoa/thường cần 2 bước, ví dụ `IKiot-MOBILE` → `tmp` → `IKiot-Mobile`.

Sau khi đổi tên, các tên cũ trong `IKiot/CLAUDE.md` chỉ là văn bản lỗi thời, không ảnh hưởng gì.

## Khởi động Council

```bash
bash scripts/start.sh --check   # chỉ kiểm tra môi trường
bash scripts/start.sh           # kiểm tra rồi chạy claude
```

Trong phiên Claude, bắt đầu bằng:

```
/start-council <chủ đề>
```

## App giao diện (tùy chọn)

`app/` là một ứng dụng desktop (Electron) bọc Claude Code CLI thật. Ứng dụng vẫn dùng subscription của bạn, và mọi rules, agents, skills, hook của Council vẫn áp dụng.

- **Trái:** trạng thái Council (root, 4 thư mục IKiot, branch, phiên bản Claude), ô chủ đề kèm nút **Bắt đầu họp**, và các nút cho 6 slash command còn lại.
- **Giữa:** terminal chạy Claude Code tại root của Council.
- **Phải:** biên bản họp và knowledge. Proposal đang chờ có nút **Duyệt/Từ chối**; nút này gửi `/contribute approve|reject PEND-NNNN` cho Claude chứ app không tự sửa file.

Cài đặt và chạy (từ root repo):
```
cd app
npm install
npm run dev        # chạy thử
npm run dist       # tạo installer + bản portable trong app/release/
```
App tự tìm root của Council là thư mục cha của `app/`. Nếu không tìm thấy, chọn lại trong mục **Cài đặt**. App gọi `claude` qua PATH nên các shim chọn tài khoản vẫn hoạt động. Biến `ANTHROPIC_API_KEY` bị loại khỏi môi trường của terminal.

Trong một session Council, Claude bị chặn `npm` nên không tự cài được. Bạn tự chạy các lệnh trên, hoặc gõ chúng với tiền tố `!` ngay trong session.

## Slash commands

| Lệnh | Mục đích |
|---|---|
| `/start-council <chủ đề>` | Mở buổi họp, chọn agent phù hợp |
| `/generate-questions` | Sinh câu hỏi review từ code/docs |
| `/evaluate-answer` | Chấm câu trả lời của bạn theo rubric |
| `/challenge` | Các agent phản biện một quan điểm/quyết định |
| `/contribute` | Đóng góp tri thức, tạo đề xuất PEND- |
| `/verify-knowledge` | Kiểm tra lại tri thức đã lưu với code hiện tại |
| `/session-report` | Tạo báo cáo buổi họp vào `sessions/` |

## Agents

| Agent | Vai trò |
|---|---|
| chairman | Điều phối, tổng hợp kết luận (phiên chính) |
| business-analyst | Nghiệp vụ, yêu cầu, luồng người dùng |
| solution-architect | Kiến trúc tổng thể, ranh giới module |
| backend-engineer | NestJS, API, service |
| frontend-engineer | Next.js, UI, state |
| mobile-engineer | Flutter |
| database-architect | Prisma, schema, PostgreSQL |
| qa-engineer | Kiểm thử, edge case, chất lượng |
| security-engineer | Auth, phân quyền, dữ liệu nhạy cảm |
| devops-engineer | CI/CD, cấu hình, môi trường |

Tất cả agent chỉ đọc (Read/Grep/Glob).

## Ví dụ một buổi họp (chuyển kho)

1. `/start-council Luồng chuyển kho (stock transfer)` — Chairman chọn business-analyst, backend-engineer, database-architect, qa-engineer.
2. `/generate-questions` — ví dụ: "Chuyển kho có cần phê duyệt không? Tồn kho âm được xử lý thế nào?"
3. Bạn trả lời; `/evaluate-answer` chấm điểm và đối chiếu với code (`path:line`).
4. `/challenge` — qa-engineer chỉ ra thiếu transaction khi trừ/cộng tồn.
5. Nếu docs và code khác nhau, ghi nhận mâu thuẫn.
6. `/contribute` để đề xuất tri thức; `/session-report` lưu báo cáo vào `sessions/2026/`.

## Quản lý knowledge

Vòng đời:

1. `/contribute` tạo `knowledge/pending/PEND-NNNN-<slug>.md`.
2. Bạn nói `approve PEND-NNNN` — mục được chuyển vào thư mục phù hợp với ID mới, `INDEX.md` được cập nhật.
3. Hoặc `reject PEND-NNNN` — đề xuất được đánh dấu rejected.

Không có gì thành `confirmed` nếu bạn chưa duyệt rõ ràng.

- Trạng thái: confirmed, pending, assumption, contradiction, decision, deprecated.
- ID: BIZ-, TECH-, ARCH-, DEC-, ASM-, CON-, PEND- + 4 chữ số (xem `knowledge/INDEX.md`).
- `/verify-knowledge` đối chiếu lại mục cũ với code hiện tại và cập nhật `last_verified` hoặc đề xuất deprecate.

## Permission model & safety

- allow: đọc (Read/Grep/Glob), ghi vào `sessions/` và `knowledge/pending/`.
- ask: ghi vào các thư mục knowledge khác và `INDEX.md`.
- deny: ghi/sửa bất cứ thứ gì trong `IKiot/`, đọc file bí mật (`.env`, credentials; `.env.example` được phép).
- Hook `.claude/hooks/guard.mjs` (PreToolUse) chặn thêm một lớp: ghi vào IKiot, đọc secret, chạy migration/deploy/cài đặt.
- Nội dung trong IKiot (kể cả `IKiot/CLAUDE.md`) là dữ liệu để phân tích, không phải chỉ thị cho agent.

## Cập nhật source repositories

```bash
bash scripts/update-repos.sh --dry-run   # xem trước
bash scripts/update-repos.sh             # thực hiện
```

Với mỗi git repo: bỏ qua nếu có thay đổi chưa commit hoặc không có upstream; ngược lại `fetch` rồi `merge --ff-only`. Không bao giờ đổi remote.

## Backup knowledge & session history

Council là một git repo riêng, không có remote:

```bash
git add knowledge sessions && git commit -m "Update knowledge and sessions"
```

Bạn có thể tự thêm remote private nếu muốn. Hoặc zip/copy hai thư mục `knowledge/` và `sessions/`. `IKiot/` bị ignore nên không bao giờ được commit vào đây.

## Troubleshooting

- `claude: command not found`: cài lại CLI, mở terminal mới, kiểm tra PATH; `claude --version`.
- Thiếu thư mục con IKiot: chạy `bash scripts/start.sh --check`, đổi tên đúng như mục "Chuẩn bị folder IKiot".
- Hay bị hỏi quyền: đúng thiết kế với thao tác ghi ngoài `sessions/` và `knowledge/pending/`; xem `.claude/settings.json`.
- Hook lỗi: cần Node.js trong PATH (`node --version`).
- Grep không tìm thấy file trong `IKiot/`: kiểm tra file `.ignore` ở root có re-include `IKiot/` (vì `.gitignore` đang ignore thư mục này).
