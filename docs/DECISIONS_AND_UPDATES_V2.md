# Decision & Specification Baseline v2 (Working Draft)

**Mục đích:** Ghi nhận từng quyết định và phần đặc tả bổ sung khi giải quyết lần lượt 7 vấn đề kiến trúc từ `PROJECT_ARCHITECTURE_REVIEW.md`.  
**Nguyên tắc:** Giữ nguyên các tài liệu `v1.0-draft` cho đến khi chốt xong cả 7 vấn đề; không tự suy đoán chính sách số liệu/pháp lý chưa được xác nhận (các tham số nghiệp vụ được đánh dấu `[Cần chốt chính sách]`).

---

## Vấn đề 1: Bổ sung đầy đủ Phạm vi Release 1 & Biên giới 100% Feature Parity

**Trạng thái:** Đã bổ sung đặc tả chi tiết (áp dụng phương án khuyến nghị; chủ dự án có thể điều chỉnh lại nhãn `P0/P1` bất cứ lúc nào).

### 1.1 Tổng hợp phạm vi đã chốt (đề xuất chuẩn)

| Hạng mục | Phân loại | Quyết định phạm vi | Ghi chú |
|---|:---:|---|---|
| **Quản lý thiết bị / bộ kit Robotics (`Assets`)** | **P1** (đặc tả sẵn đầy đủ) | Bổ sung đầy đủ FR, DB, quyền, workflow, API và UX Web/Mobile | Đưa sẵn vào schema/module boundary để không vỡ kiến trúc; có thể kéo lên P0 nếu trung tâm muốn quản lý kit ngay đợt đầu |
| **Phụ huynh / Người giám hộ & Đồng ý hình ảnh (`Guardians & Consents`)** | **P0** | Bắt buộc đi kèm bảng `students` | Liên hệ khẩn cấp + đồng ý xử lý dữ liệu trẻ em / đăng ảnh dự án Robotics lên web public |
| **Điểm danh học viên (`Student Attendance`)** | **P0** | Tách biệt hoàn toàn khỏi điểm danh *nhân viên* | Thực hiện theo từng buổi `teaching_sessions` trên cả Web & Mobile |
| **Quản lý nghỉ phép nhân sự (`Leave Requests`)** | **P0** | Tách biệt khỏi đổi ca (`schedule_change_requests`) | Liên kết trực tiếp kiểm tra xung đột xếp lịch và đầu vào bảng công |
| **Biên giới Public Web vs 100% Parity Mobile** | **P0** | 100% Parity áp dụng cho **toàn bộ ứng dụng nội bộ (6 vai trò)** gồm cả **CMS, Leads/CRM và xem trước trang public** | Khách vãng lai/phụ huynh dùng Public Website (Next.js SEO/SSR). Student/Parent portal vẫn nằm ngoài phạm vi bản đầu (P2) |
| **Mô hình tổ chức** | **P0** | **Single-Organization, Multi-Branch** | Vẫn giữ cột `organization_id` nhất quán trên các bảng nghiệp vụ để sẵn sàng mở rộng đa trung tâm (SaaS) trong tương lai |

---

### 1.2 Bổ sung đặc tả: Module `Assets` (Thiết bị & Bộ kit Robotics) — `P1`

#### Yêu cầu chức năng (SRS bổ sung)
- **FR-AST-001 (P1):** Quản lý danh mục thiết bị (`categories`: LEGO/VEX/Arduino kit, cảm biến, laptop/tablet, công cụ thực hành).
- **FR-AST-002 (P1):** Quản lý từng tài sản/bộ kit hoặc lô số lượng (`asset_code`, serial, QR/barcode, cơ sở sở hữu `branch_id`, tình trạng: `available`, `assigned`, `in_maintenance`, `damaged`, `retired`).
- **FR-AST-003 (P1):** Cấp phát/mượn/trả thiết bị cho cơ sở, lớp học hoặc giáo viên phụ trách kèm ghi chú tình trạng trước và sau.
- **FR-AST-004 (P1):** Báo hỏng, ghi nhận bảo trì/sửa chữa và theo dõi lịch sử sử dụng.
- **FR-AST-005 (P1):** Quét mã QR/Barcode trên Mobile (hoặc nhập mã/dùng cam trên Web) để mượn/trả/kiểm kê nhanh.

#### Quyền (Permissions bổ sung)
- `asset.read` (xem theo branch scope)
- `asset.manage` (CRUD danh mục & thiết bị, cập nhật bảo trì)
- `asset.assign` (cấp phát, xác nhận mượn/trả)
- `asset.report_issue` (giáo viên/trợ giảng báo thiếu linh kiện/hư hỏng)

#### Bảng dữ liệu logic (Database bổ sung)
- `asset_categories(id, organization_id, code, name, tracking_mode [serialized|quantity], description, status, created_at, updated_at)`
- `assets(id, organization_id, branch_id, category_id, asset_code, qr_code, name, serial_number, quantity_total, quantity_available, condition_status, purchase_date, note, version, archived_at, created_at, updated_at)`
- `asset_assignments(id, organization_id, branch_id, asset_id, class_id [nullable], session_id [nullable], employee_id [nullable], quantity, assigned_at, due_at, returned_at, condition_out, condition_in, status, assigned_by, returned_to, note)`
- `asset_maintenance_logs(id, organization_id, branch_id, asset_id, reported_by, issue_description, maintenance_status, resolved_at, cost_vnd [bigint nullable], note, created_at, updated_at)`

#### Quy trình nghiệp vụ (Workflow bổ sung)
1. Admin/CM tạo danh mục và nhập thiết bị gắn `branch_id` + mã QR.
2. Giáo viên hoặc Quản lý tạo phiếu mượn gắn lớp/buổi học (quét QR trên Mobile hoặc chọn mã trên Web).
3. Khi trả thiết bị, người nhận xác nhận số lượng và tình trạng; nếu thiếu linh kiện/hỏng → tự tạo bản ghi `asset_maintenance_logs` và cảnh báo CM/Admin.
4. Khi nhân sự offboarding, hệ thống kiểm tra thiết bị còn đang đứng tên chưa trả.

#### API Contract bổ sung
- `GET /assets`, `POST /assets`, `GET /assets/{id}`, `PATCH /assets/{id}`
- `GET /asset-categories`, `POST /asset-categories`
- `POST /assets/{id}/assign`, `POST /asset-assignments/{id}/return`
- `POST /assets/{id}/issues`, `PATCH /asset-maintenance/{id}`

#### Parity Web ↔ Mobile
- **Web:** Bảng kiểm kê, lọc theo cơ sở/trạng thái, modal cấp phát, lịch sử bảo trì.
- **Mobile:** Quét QR bằng camera, danh sách card theo tình trạng, nút mượn/trả/báo hỏng 1 chạm + chụp ảnh hư hỏng.

> *Chính sách cần chốt khi triển khai:* `[Cần chốt chính sách]` có theo dõi chi tiết từng linh kiện lẻ trong bộ kit hay chỉ theo bộ/kit? Có cần duyệt khi mượn mang về/chuyển liên cơ sở không?

---

### 1.3 Bổ sung đặc tả: Phụ huynh, Đồng ý hình ảnh & Điểm danh học viên — `P0`

#### Yêu cầu chức năng (SRS bổ sung)
- **FR-EDU-008 (P0):** Quản lý thông tin phụ huynh/người giám hộ gắn với học viên (quan hệ, SĐT, email, liên hệ khẩn cấp, cờ liên hệ chính).
- **FR-EDU-009 (P0):** Quản lý đồng ý (consent) của phụ huynh theo từng mục đích: xử lý dữ liệu học viên, liên hệ tư vấn, **sử dụng hình ảnh/video dự án Robotics trên website/mạng xã hội** (kèm thời điểm, người ghi nhận, phiên bản điều khoản, và trạng thái thu hồi).
- **FR-EDU-010 (P0):** Điểm danh học viên theo từng buổi `teaching_sessions` với **3 chế độ cấu hình linh hoạt theo khóa/lớp (`student_attendance_mode`)**:
  1. `headcount_only`: Chỉ báo cáo sĩ số đầu giờ (`present_count`, `absent_count`, ghi chú).
  2. `roster_checklist`: Điểm danh từng học viên theo danh sách (`present`, `absent_unexcused`, `absent_excused`, `late`, `left_early`, ghi chú).
  3. `roster_with_photo`: Điểm danh theo danh sách **kèm hình ảnh từng học viên** *(private bucket, auto strip EXIF GPS, signed URL ngắn hạn, áp dụng chính sách bảo mật/lưu trữ dữ liệu trẻ em chặt chẽ)*.
  - *Ràng buộc cấu hình:* Cảnh báo nếu lớp bật `requires_student_learning_log = true` nhưng lại chọn `headcount_only` (vì nhật ký học tập cần biết đích danh học viên nào có mặt).
- **FR-EDU-011 (P0):** Chặn/cảnh báo khi đăng ảnh dự án/CMS có gắn học viên chưa có `media_consent = granted`.

#### Quyền (Permissions bổ sung)
- `student.guardian.read`, `student.guardian.manage` (hạn chế chặt theo scope lớp được phân công / branch)
- `student.consent.read`, `student.consent.manage`
- `student.attendance.read`, `student.attendance.mark` (GV/TG cho lớp được phân công; AM/CM theo branch)

#### Bảng dữ liệu logic (Database bổ sung)
- Bổ sung trên `courses` / `classes`: `student_attendance_mode [headcount_only|roster_checklist|roster_with_photo]` (đặt mặc định trên `courses`, ghi đè được trên từng `classes`).
- Bổ sung trên `students`: `student_code`, `home_branch_id`, `nickname` (tùy chọn), `note`, `archived_at`, `version` (`UNIQUE(organization_id, student_code)`).
- `student_guardians(id, organization_id, full_name, phone, email, relationship_note, status, created_at, updated_at)`
- `student_guardian_links(id, organization_id, student_id, guardian_id, relationship, is_primary, is_emergency_contact)`
- `guardian_consents(id, organization_id, student_id, guardian_id, consent_type [data_processing|communication|media_public], policy_version, status [granted|revoked], evidence_source [form|paper_scan|in_person], evidence_path [nullable], granted_at, revoked_at, recorded_by)`
- `session_headcount_reports(id, organization_id, branch_id, session_id, expected_count, present_count, absent_count, note, recorded_by, recorded_at, updated_at, version)` — `UNIQUE(session_id)` (cho chế độ `headcount_only`).
- `student_attendance(id, organization_id, branch_id, session_id, student_id, status, photo_storage_path [nullable], photo_captured_at [nullable], check_in_note, marked_by, marked_at, updated_at, version)` — `UNIQUE(session_id, student_id)` (cho `roster_checklist` và `roster_with_photo`).

#### API Contract bổ sung
- `GET /students/{id}/guardians`, `POST /students/{id}/guardians`, `PATCH /guardians/{id}`
- `GET /students/{id}/consents`, `POST /students/{id}/consents`, `POST /consents/{id}/revoke`
- `GET /sessions/{id}/student-attendance`, `PUT /sessions/{id}/student-attendance` (idempotent bulk save cho danh sách hoặc `headcount_only`), `POST /sessions/{id}/student-attendance/{studentId}/photo` (signed upload URL)

#### Parity Web ↔ Mobile
- **Web:** Roster + drawer phụ huynh + badge consent + bảng điểm danh nhanh cả lớp.
- **Mobile:** Card danh sách lớp + nút gọi nhanh/SMS phụ huynh (nếu có quyền) + checklist điểm danh 1 tay + badge cảnh báo chưa đồng ý chụp ảnh.

> *Chính sách cần chốt khi triển khai:* `[Cần chốt chính sách]` Có cho phép GV xem SĐT phụ huynh trực tiếp hay chỉ CM/AM/Admin? Điểm danh học viên có tự động gửi thông báo (ngoài phạm vi Parent Portal P2) hay chỉ lưu nội bộ?

---

### 1.4 Bổ sung đặc tả: Quản lý nghỉ phép (`Leave Requests`) — `P0`

#### Yêu cầu chức năng (SRS bổ sung)
- **FR-LEV-001 (P0):** Nhân viên tạo, chỉnh sửa (khi còn `draft`), gửi (`submitted`) và rút (`withdrawn`) đơn xin nghỉ phép theo khoảng ngày/giờ và loại nghỉ.
- **FR-LEV-002 (P0):** Quản lý được phân quyền xem danh sách đơn trong phạm vi và duyệt (`approved`) hoặc từ chối (`rejected`) kèm lý do bắt buộc.
- **FR-LEV-003 (P0):** Khi đơn nghỉ phép được duyệt:
  - Hệ thống kiểm tra và **liệt kê mọi buổi dạy/đào tạo bị trùng** để quản lý xử lý phân công dạy thay hoặc hủy buổi (không tự ý xóa GV khỏi ca dạy khi chưa xử lý thay thế!).
  - Đánh dấu khung thời gian vào cơ chế kiểm tra xung đột xếp lịch (`employee_busy_slots`).
  - Liên kết thông tin loại nghỉ sang quy trình rà soát bảng công (`timesheet`).
- **FR-LEV-004 (P0):** Tuân thủ Separation of Duties — nhân sự **không được tự duyệt đơn nghỉ của chính mình**.

#### Quyền (Permissions bổ sung)
- `leave.submit` (nhân viên tạo/rút đơn của chính mình)
- `leave.read_own`, `leave.read_branch`, `leave.read_org`
- `leave.review` (duyệt/từ chối đơn trong scope)
- `leave.policy.manage` (cấu hình danh mục loại nghỉ)

#### Bảng dữ liệu logic (Database bổ sung)
- `leave_types(id, organization_id, code, name, is_paid_flag [nullable/config], requires_attachment, active)` — *không tự gán cứng ngày phép luật định; cấu hình theo chính sách trung tâm*.
- `leave_requests(id, organization_id, branch_id [nullable], employee_id, leave_type_id, starts_at, ends_at, reason, attachment_path [nullable], status [draft|submitted|approved|rejected|withdrawn|cancelled], reviewed_by, reviewed_at, reviewer_note, version, created_at, updated_at)` — `CHECK (ends_at > starts_at)`.
- `leave_session_impacts(id, organization_id, leave_request_id, session_id, resolution_status [pending_replacement|reassigned|cancelled_session], resolved_by, resolved_at)`

#### Quy trình nghiệp vụ (Workflow bổ sung)
1. Nhân viên gửi đơn nghỉ (kèm lý do / minh chứng nếu loại nghỉ yêu cầu).
2. Hệ thống tự động cảnh báo các buổi dạy/đào tạo giao nhau với khoảng thời gian nghỉ.
3. Quản lý duyệt/từ chối (không tự duyệt đơn của mình); nếu duyệt → tạo `leave_session_impacts` cho các ca bị ảnh hưởng và thông báo AM/CM xử lý người thay thế.
4. Khi bảng công chạy cuối kỳ, hiển thị rõ tham chiếu đơn nghỉ đã duyệt để HR đối chiếu theo chính sách lương.

#### API Contract bổ sung
- `GET /leave-types`, `POST /leave-types`
- `GET /leave-requests`, `POST /leave-requests`, `PATCH /leave-requests/{id}`
- `POST /leave-requests/{id}/submit`, `POST /leave-requests/{id}/withdraw`
- `POST /leave-requests/{id}/review` (approve/reject + lý do + conflict preview)

#### Parity Web ↔ Mobile
- **Web:** Lịch/bảng đơn nghỉ + drawer xem các buổi dạy bị ảnh hưởng + duyệt nhanh.
- **Mobile:** Form gửi đơn + chụp/đính kèm giấy tờ + cảnh báo trùng buổi + hàng chờ duyệt trên tab *Inbox / Approvals*.

> *Chính sách cần chốt khi triển khai:* `[Cần chốt chính sách]` Danh mục loại nghỉ cụ thể (phép năm, ốm, việc riêng, không lương…), hạn mức ngày phép (nếu có), thời gian báo trước tối thiểu, và cách tính công/lương từng loại nghỉ.

---

### 1.5 Chốt biên giới Public Website & 100% Feature Parity

- **Public Website (`apps/public-web`):** Dành cho khách vãng lai, phụ huynh, học viên (Next.js SSR/SEO, không đăng nhập). Chức năng: giới thiệu trung tâm, khóa học, dự án Robotics (chỉ dùng ảnh có `media_consent = granted`), thành tích, tin tức/sự kiện, đội ngũ giáo viên (lấy từ `cms_team_profiles` có consent, **không query bảng `employees`**), form tư vấn/đăng ký học thử (có Turnstile + rate limit + consent checkbox).
- **Internal Management Platform (`apps/admin-web` & `apps/mobile`):** **BẮT BUỘC 100% Feature Parity** cho cả 6 vai trò, bao gồm:
  - Toàn bộ nghiệp vụ quản trị, nhân sự, học vụ, lịch dạy, điểm danh (cả trên Web & Mobile), đào tạo, nghỉ phép, bảng công, tính/duyệt/khóa lương, phiếu lương, báo cáo, cài đặt, audit log, và (P1) Assets.
  - Toàn bộ **CMS & Leads/CRM** quản lý nội dung và khách hàng của Public Website.
  - **Xem trước (Preview) trang Public Website** ngay trong Mobile App (in-app WebView tới draft preview URL có token ngắn hạn) — không xây dựng app mobile riêng cho khách vãng lai/phụ huynh ở Release 1.

---

### 1.6 Chốt mô hình tổ chức: Single-Organization, Multi-Branch

- Release 1 vận hành cho **1 tổ chức STEM Robotics duy nhất có nhiều cơ sở và điểm trường liên kết**.
- Mọi bảng nghiệp vụ vẫn **giữ cột `organization_id`** và composite FK/index theo `organization_id` để đảm bảo cô lập dữ liệu sạch và không phải thiết kế lại DB nếu mở rộng thành SaaS đa trung tâm sau này.
- Public Website, domain và cấu hình mặc định gắn với 1 tổ chức hiện tại (không cần multi-domain/tenant routing phức tạp ở Release 1).

---

## Vấn đề 2: Kiến trúc Backend API dùng chung Web & Mobile (Option B — Modular Monolith API)

**Trạng thái:** Đã chốt bởi chủ dự án (**Option B**).

### 2.1 Quyết định kiến trúc (Tóm tắt ADR-001)

Xây dựng một dịch vụ **Modular Monolith Backend API duy nhất (`apps/api` — TypeScript + Hono hoặc Fastify)** chạy độc lập, kết hợp **Supabase** làm nền tảng hạ tầng cho **Auth, PostgreSQL (+ PostGIS & RLS), Storage và Realtime**.

```mermaid
flowchart TB
    subgraph Clients["Client Surfaces"]
        PW["apps/public-web (Next.js SSR/SEO)"]
        AW["apps/admin-web (Next.js App Router)"]
        MA["apps/mobile (React Native + Expo)"]
    end

    subgraph Shared["Shared Monorepo Packages"]
        PT["packages/types"]
        PV["packages/validation (Zod)"]
        PB["packages/business-rules (pure helpers)"]
        PC["packages/api-client (OpenAPI typed SDK)"]
        PD["packages/design-tokens"]
    end

    subgraph API["apps/api — Single Backend API Layer (/v1)"]
        GW["Auth JWT Verify · RBAC/Scope · Rate Limit · Request ID · Version Check"]
        MOD["13 Domain Modules (IAM, Org, HR, Edu, Schedule, Leave, Training, Attendance, Timesheet, Payroll, CMS, Leads, Assets, Reports, Audit)"]
        JOB["Export Generator (PDF/XLSX/CSV) & Background Worker (Notifications, Missing Check-out flags)"]
    end

    subgraph Infra["Supabase Managed Infrastructure"]
        SA["Supabase Auth (JWT + MFA + Revocation)"]
        PG["PostgreSQL + PostGIS + RLS (User JWT Context)"]
        ST["Supabase Storage (Public CMS + Private Signed URLs)"]
        RT["Supabase Realtime (Private Broadcast Events)"]
    end

    PW -->|"Public GET / Lead POST"| GW
    AW -->|"HTTPS + Bearer/Cookie JWT"| GW
    MA -->|"HTTPS + Bearer JWT"| GW
    PW -.-> Shared
    AW -.-> PC
    MA -.-> PC
    PC --> PT
    PC --> PV
    GW --> MOD --> PG
    MOD --> SA
    MOD --> ST
    MOD --> RT
    JOB --> PG
    JOB --> ST
    AW -.->|"Subscribe nhẹ (event ID)"| RT
    MA -.->|"Subscribe nhẹ (event ID)"| RT
```

**Lý do chọn Option B:**
- Đảm bảo **100% Parity Backend**: Web và Mobile gọi **cùng 1 REST/OpenAPI `/v1` contract**, cùng validation, cùng mã lỗi, cùng business logic và cùng transaction.
- Transaction phức tạp (phân công lịch + kiểm tra trùng, check-in/out, close timesheet, tính/khóa payroll) viết và kiểm thử bằng TypeScript + DB transaction rõ ràng, dễ debug hơn PL/pgSQL thuần.
- Xuất PDF/XLSX/CSV và xử lý ảnh (strip EXIF/compress) chạy bằng thư viện Node chuẩn ổn định, không bị giới hạn runtime Deno của Edge Functions.
- Không cold start cho các tác vụ chấm công sát giờ dạy; chi phí vận hành container nhỏ cho 20–50 nhân sự thấp.

**Trade-off chấp nhận:** Thêm 1 service (`apps/api`) cần triển khai & giám sát (VD: Fly.io / Cloud Run / Railway cùng region với Supabase).

### 2.2 Ranh giới bắt buộc (Hard Architectural Rules)

1. **Cấm đặt business logic hoặc database mutation trong Next.js Server Actions / Route Handlers** (trừ vai trò BFF mỏng phục vụ `HttpOnly` cookie session proxy hoặc revalidation cache cho `apps/public-web`).
2. **Client Web và Mobile không ghi trực tiếp vào bảng nghiệp vụ qua Supabase PostgREST.** Mọi truy vấn/mutation nghiệp vụ đi qua `apps/api` qua `packages/api-client`.
3. **Dual-layer Authz (Defense-in-Depth):** `apps/api` xác thực JWT + kiểm tra RBAC/Scope + truyền **ngữ cảnh user JWT / session claims** vào PostgreSQL để **RLS vẫn đóng vai trò chốt chặn thứ 2**. Khóa `service_role` chỉ được phép dùng cho tác vụ hệ thống hẹp (mời/khóa user ở Auth, job nền, phát sự kiện nội bộ) và phải kiểm tra quyền trước khi gọi.
4. **Hợp đồng API duy nhất (Contract-First):** OpenAPI 3.1 spec được sinh từ Zod schemas tại `apps/api` / `packages/validation` → tự động sinh typed SDK ở `packages/api-client` cho cả Web và Mobile.
5. **Tách quyền dữ liệu:** Server luôn tự suy diễn `actor_user_id`, `employee_id`, `organization_id`, `server_timestamp` từ phiên đăng nhập và đồng hồ server; tuyệt đối không tin ID nhạy cảm do client gửi lên.

### 2.3 Cấu trúc Monorepo cập nhật (v2)

- `apps/api` — Modular monolith REST API (`/v1`), OpenAPI spec, background jobs.
- `apps/public-web` — Website công khai Next.js SSR/SEO.
- `apps/admin-web` — Web quản trị nội bộ Next.js App Router.
- `apps/mobile` — App di động React Native + Expo (100% Parity nội bộ).
- `packages/types` — Kiểu domain & DTO dùng chung.
- `packages/validation` — Zod schemas dùng chung (Web, Mobile, API).
- `packages/business-rules` — Helper thuần không I/O/secret (định dạng tiền tệ VND, timezone, preview công thức, permission UI helpers).
- `packages/api-client` — SDK gọi `/v1` tự sinh từ OpenAPI (kèm refresh token, `request_id`, `idempotency_key`, parse lỗi chuẩn).
- `packages/design-tokens` — Màu sắc, typography, spacing, trạng thái badge chuẩn.
- `supabase/migrations` & `supabase/seed` — Schema, PostGIS, RLS, triggers, dữ liệu mẫu ẩn danh.
- `docs/` & `docs/adr/` — Nguồn sự thật duy nhất và Architecture Decision Records.
- `tests/` — Contract tests, RLS integration tests, payroll golden fixtures, Playwright & Maestro E2E.

### 2.4 Chuẩn giao tiếp, Đồng bộ & Kiểm soát đồng thời

- **Versioning & Tương thích ngược:** Toàn bộ endpoint có tiền tố `/v1/...`. Header `X-Client-Platform` (`web` | `ios` | `android`), `X-App-Version`, `X-Request-Id`.
- **Error Envelope thống nhất:** `{ code, message, details?, request_id }`.
- **Pagination chuẩn:** Hỗ trợ cursor/page pagination đồng nhất cho cả bảng Web và infinite scroll Mobile.
- **Idempotency (`Idempotency-Key` header):** Bắt buộc cho `check-in`, `check-out`, `timesheets/generate`, `payroll-runs`, `payroll-runs/{id}/calculate`, `public/leads`, và bulk saves — lưu kết quả vào bảng `idempotency_keys`.
- **Optimistic Locking (`version`):** Mọi bản ghi có thể bị sửa song song trên Web & Mobile trả về `version`. Request sửa/duyệt/khóa gửi kèm `expected_version`; nếu lệch trả `409 Conflict` kèm thông tin bản mới nhất để client hỏi/tải lại, không ghi đè âm thầm.
- **Chiến lược Realtime + TanStack Query:**
  - Web & Mobile dùng **TanStack Query** chung quy ước query key.
  - Khi mutation thành công, `apps/api` phát **broadcast event nhẹ** qua Supabase Realtime **private channel** theo phạm vi (`org:{id}`, `branch:{id}`, `user:{id}`), ví dụ `{ entity: "attendance_exception", id, version, action }`.
  - **Không bao giờ** đẩy số tiền lương, tọa độ GPS hoặc PII nhạy cảm qua payload WebSocket. Client nhận sự kiện sẽ invalidate query key để fetch lại qua `apps/api` có kiểm tra quyền.
- **Xuất file dùng chung (PDF/XLSX/CSV):** Mọi tác vụ export đi qua `apps/api` → sanitize CSV/Excel formula injection → lưu file tạm ở private bucket (TTL ngắn, VD 15–60 phút) → ghi `data_export_logs` → trả signed URL (Web download, Mobile mở OS Share Sheet).
- **Quản lý phiên bản Mobile App (Force/Soft Update):** Endpoint `GET /v1/app/version-policy` trả `{ min_supported_version, latest_version, update_mode, store_url, message }`. Middleware API trả `426 Upgrade Required` nếu app quá cũ trước thay đổi breaking.
- **Health & Observability:** `GET /health/live`, `GET /health/ready`, structured JSON logs gắn `request_id`, tích hợp error tracking kèm **PII scrubbing**.

### 2.5 Danh mục nhóm endpoint `/v1` đầy đủ (bổ sung cho `API_CONTRACT.md`)

Ngoài các endpoint đã có ở bản v1, bổ sung đầy đủ các nhóm còn thiếu để đạt 100% Parity:
- **System / App:** `GET /v1/app/version-policy`, `GET /v1/health/live`, `GET /v1/health/ready`
- **Auth & Sessions:** `POST /v1/auth/invite`, `POST /v1/auth/deactivate/{userId}`, `GET /v1/me/sessions`, `DELETE /v1/me/sessions/{id}`, `POST /v1/me/device-tokens`, `DELETE /v1/me/device-tokens/{id}`
- **Organization & Policies:** `GET/PATCH /v1/organization`, `GET/PUT /v1/policies/attendance`, `GET/POST/PATCH /v1/holidays`, `GET/POST/PATCH /v1/work-types`
- **Roles & Permissions:** `GET /v1/roles`, `GET /v1/permissions`, `PUT /v1/roles/{id}/permissions`, `POST/DELETE /v1/employees/{id}/roles`
- **Employees & Capabilities:** `GET/POST/PATCH /v1/employees/{id}`, `GET/PATCH /v1/employees/{id}/private-profile`, `GET/POST/PATCH /v1/skills`, `POST /v1/employees/{id}/skills`, `GET/POST/DELETE /v1/employees/{id}/documents` (signed URLs)
- **Courses, Classes & Students:** `GET/POST/PATCH /v1/courses`, `POST /v1/courses/{id}/versions`, `PUT /v1/courses/{id}/staffing-requirements`, `GET/POST/PATCH /v1/classes`, `GET/POST/DELETE /v1/classes/{id}/enrollments`, `GET/POST/PATCH /v1/students`, `students/{id}/guardians`, `students/{id}/consents`, `PUT /v1/sessions/{id}/student-attendance`, `GET/POST /v1/students/{id}/assessments`
- **Scheduling, Availability & Leave:** `GET/POST/PATCH /v1/sessions`, `POST /v1/sessions/recurring`, `POST /v1/sessions/{id}/acknowledge`, `POST /v1/sessions/{id}/cancel`, `GET /v1/sessions/{id}/revisions`, `GET /v1/schedules/export` (CSV/ICS), `POST /v1/availability/recurring`, `GET/POST/PATCH /v1/leave-types`, `GET/POST/PATCH /v1/leave-requests`, `POST /v1/leave-requests/{id}/review`
- **Teaching Reports:** `GET/POST/PATCH /v1/sessions/{id}/reports`, `GET /v1/teaching-reports/review-queue`, `POST /v1/teaching-reports/{id}/review`
- **Training:** `GET/POST/PATCH /v1/training-events`, `POST /v1/training-events/{id}/participants`, `PUT /v1/training-events/{id}/attendance`, `POST /v1/training-events/{id}/complete`
- **Attendance:** Bổ sung `POST /v1/attendance/qr-verify` (tùy chọn FR-ATT-010), `GET /v1/attendance/{id}/evidence`, `POST /v1/attendance/adjustments/{id}/review`, `GET /v1/me/attendance`
- **Timesheets & Disputes:** `GET /v1/me/timesheets`, `POST /v1/timesheets/{id}/return`, `POST /v1/timesheets/{id}/adjustments`, `POST /v1/timesheet-disputes`, `POST /v1/timesheet-disputes/{id}/review`
- **Payroll & Payslips:** `GET/POST/PATCH /v1/pay-profiles`, `GET/POST/PATCH /v1/pay-rate-rules`, `GET/POST/PATCH /v1/pay-components`, `POST /v1/payroll-runs/{id}/submit`, `POST /v1/payroll-runs/{id}/return`, `POST /v1/payroll-runs/{id}/cancel`, `POST /v1/payroll-runs/{id}/adjustment-runs`, `POST /v1/payroll-runs/{id}/release-payslips`, `GET /v1/me/payslips`, `GET /v1/me/payslips/{id}/pdf`
- **Assets (P1):** Nhóm `/v1/asset-categories`, `/v1/assets`, `/v1/asset-assignments`, `/v1/asset-maintenance`
- **CMS Admin & Media:** `GET/POST/PATCH /v1/cms/pages`, `/v1/cms/posts`, `/v1/cms/team-profiles`, `/v1/cms/media` (signed upload), `POST /v1/cms/{type}/{id}/publish|unpublish|archive`, `GET /v1/cms/{type}/{id}/preview-token`
- **Leads / CRM:** `GET /v1/leads`, `PATCH /v1/leads/{id}`, `POST /v1/leads/{id}/activities`, `POST /v1/leads/export`
- **Notifications, Dashboard, Reports & Audit:** `GET /v1/dashboard/summary`, `GET /v1/notifications`, `POST /v1/notifications/{id}/read`, `POST /v1/notifications/read-all`, `GET/PUT /v1/notification-preferences`, `GET /v1/reports/{type}`, `POST /v1/reports/{type}/export`, `GET /v1/audit-logs`, `GET /v1/data-export-logs`

> *Hạ tầng cần chốt trước Phase 1:* `[Cần chốt chính sách]` Chọn nơi deploy `apps/api` (Fly.io / Cloud Run / Railway), vùng hosting (gợi ý `ap-southeast-1` Singapore trừ khi pháp lý yêu cầu đặt tại Việt Nam), và dịch vụ email / push / error tracking.

---

## Vấn đề 3: Điều hướng Mobile 100% Parity, UX Chuyển đổi & Điểm danh GPS trên Web

**Trạng thái:** Đã chốt bởi chủ dự án (**3A** + đồng ý toàn bộ đề xuất).

### 3.1 Cấu trúc điều hướng Mobile App (`apps/mobile`) — Role-Adaptive 5 Tabs

| Bottom Tab | Nội dung hiển thị (lọc theo permission, không loại bỏ tính năng) |
|---|---|
| **1. Trang chủ (`Home`)** | Thích ứng vai trò: *Giáo viên/Trợ giảng* thấy ca sắp tới, nút Check-in 1 chạm, báo cáo chưa nộp; *Quản lý/HR/Admin* thấy KPI cơ sở, cảnh báo xung đột lịch, và lối tắt tới việc cần duyệt hôm nay |
| **2. Lịch (`Schedule`)** | Xem lịch ngày/tuần/tháng (cá nhân, lớp, cơ sở); gửi/duyệt lịch rảnh; tạo/sửa/lặp/xuất bản buổi dạy; đổi ca; xin nghỉ phép; xuất CSV/ICS |
| **3. Chấm công (`Attendance`)** | Check-in/out GPS (+ quét QR tùy chọn), phản hồi khoảng cách/sai số trực quan, lịch sử cá nhân, gửi giải trình **và tab con Hàng chờ duyệt ngoại lệ** (kèm mini-map so sánh tọa độ) cho vai trò có `attendance.review` |
| **4. Hộp thư & Duyệt (`Inbox`)** | Trung tâm thông báo thời gian thực (deep link mở thẳng bản ghi) **+ gom toàn bộ yêu cầu chờ duyệt** (đổi ca, nghỉ phép, ngoại lệ điểm danh, bảng công, bảng lương, báo cáo giảng dạy) |
| **5. Menu / Quản trị (`More`)** | Chứa đầy đủ toàn bộ phân hệ còn lại theo đúng permission: *Cơ sở & Địa điểm*, *Nhân sự & Tài liệu*, *Vai trò & Phân quyền*, *Khóa học / Lớp / Học viên / Điểm danh HV*, *Đào tạo nội bộ*, *Bảng công (Timesheets)*, *Tính lương & Phiếu lương (Payroll)*, *CMS & Media*, *Leads / CRM*, *Assets (P1)*, *Báo cáo & Xuất file*, *Cài đặt & Audit Log*, *Hồ sơ cá nhân & Thiết bị đăng nhập* |

### 3.2 Quy ước chuyển đổi UX Desktop → Mobile (Giữ nguyên 100% chức năng)

- **Data Table rộng** → Danh sách Card (3–5 trường trọng tâm) + Filter/Sort Bottom Sheet + màn hình Chi tiết.
- **Calendar nhiều giáo viên/cơ sở** → Chế độ **Agenda / Day-lane / Mini-month** giữ đủ toàn bộ bộ lọc giống Web.
- **CMS Rich-text Editor** → Structured Block Editor lưu chung **JSON schema** (tương thích hiển thị/chỉnh sửa hoàn toàn giữa Web và Mobile) + SEO accordion.
- **Public Website Preview** → In-app WebView mở draft preview URL dùng token ngắn hạn (tự hết hạn, không lộ draft công khai).
- **Bản đồ chọn Geofence** → Mobile dùng Full-screen Map Pin Picker + slider bán kính + nút *"Lấy vị trí hiện tại"* (hỗ trợ đắc lực khi cấu hình trực tiếp tại cơ sở/trường liên kết).
- **Xuất file (PDF / XLSX / CSV / ICS)** → `apps/api` sinh file vào private bucket tạm → trả signed URL; Web tải trực tiếp, Mobile mở **OS Share Sheet**.
- **Deep Linking đồng nhất Web ↔ Mobile:** `apps/admin-web` (Next.js App Router) và `apps/mobile` (Expo Router) dùng cùng cấu trúc đường dẫn ngữ nghĩa (VD: `/attendance/exceptions/[id]`, `/payroll/runs/[id]`, `/sessions/[id]`) để thông báo Push/Email/In-app mở chính xác cùng màn hình trên cả hai nền tảng.
- **Xác nhận thao tác rủi ro cao trên Mobile:** *Khóa bảng lương*, *Xuất bản lịch*, *Vô hiệu hóa nhân sự*, *Thay đổi quyền* luôn có modal xác nhận nêu rõ hậu quả; riêng *Khóa lương* và *Gán/gỡ quyền nhạy cảm* yêu cầu **step-up authentication** (nhập lại mật khẩu hoặc OTP).

### 3.3 Chính sách Điểm danh GPS trên Web & Mobile (**Chốt phương án 3A**)

- **Web (`apps/admin-web`):** Cho phép check-in/out bằng **Browser Geolocation API**.
  - Hiển thị rõ cảnh báo nếu trình duyệt desktop trả tọa độ qua Wi-Fi/IP có sai số lớn.
  - Nếu `accuracy_m > max_accepted_accuracy_m`, ngoài bán kính geofence, người dùng từ chối quyền vị trí hoặc không lấy được tọa độ → server **tự gắn trạng thái `Pending Review` / `Manual Exception Required`** (không chặn cứng, không tự phê duyệt, không tự đánh dấu vắng).
- **Mobile (`apps/mobile`):** Dùng native foreground location **chỉ tại thời điểm người dùng chủ động bấm check-in/out** (tuyệt đối không theo dõi ngầm liên tục). Thu thập tọa độ, `accuracy_m`, cờ cảnh báo vị trí giả lập (nếu OS trả về, chỉ dùng làm *risk flag* đưa vào review), `client_platform`, `client_timestamp` (chỉ để chẩn đoán — `server_timestamp` luôn là nguồn chân lý).
- **QR Code tùy chọn (`FR-ATT-010`):** Giữ sẵn khả năng bật thêm bước quét QR xoay vòng cho từng địa điểm cụ thể khi trung tâm cần tăng độ tin cậy hiện diện (đặc biệt tại trường liên kết trong nhà).

### 3.4 Thiết bị BYOD, Bảo mật Local & Offline Policy

- **BYOD (Bring Your Own Device):** Hỗ trợ nhân sự dùng thiết bị cá nhân, lưu token qua `expo-secure-store` (iOS Keychain / Android Keystore). Quản lý danh sách thiết bị đang đăng nhập và thu hồi từ xa qua `/v1/me/sessions` & `/v1/me/device-tokens`.
- **Sinh trắc học local (tùy chọn):** Cho phép người dùng bật FaceID / TouchID / Vân tay để mở khóa nhanh phiên đã đăng nhập trên máy cá nhân. Sinh trắc học **chỉ bảo vệ local**, không thay thế MFA phía server.
- **Hệ điều hành tối thiểu:** Theo baseline tương thích ổn định của Expo SDK tại thời điểm khởi tạo (dự kiến Android 10+ / iOS 15+, sẽ khóa con số chính xác ở Phase 1).
- **Offline UX rõ ràng:**
  - Cho phép cache **chỉ đọc** lịch dạy tuần hiện tại để giáo viên xem khi mất mạng tại trường liên kết.
  - Cho phép lưu **bản nháp cục bộ** báo cáo giảng dạy và tự gửi khi có mạng.
  - **Không hỗ trợ check-in offline tự phê duyệt:** Nếu mất mạng ngay lúc chấm công, app hiển thị rõ hướng dẫn gửi yêu cầu ngoại lệ thủ công sau khi kết nối lại (có thể đính kèm ảnh chụp minh chứng tại hiện trường nếu cần).

---

## Vấn đề 4: Dynamic Configurable RBAC, Seed Presets & Separation of Duties

**Trạng thái:** Đã chốt bởi chủ dự án (**Dynamic Configurable RBAC + Seed Presets + 5 Guardrails**).

### 4.1 Nguyên tắc thiết kế cốt lõi

1. **Permission-driven, không role-name-driven:** Backend (`apps/api`), RLS, Web và Mobile **chỉ kiểm tra cặp `(permission_key, scope)`**, tuyệt đối **không** viết điều kiện theo tên vai trò (`if role === 'HR'`).
2. **Ma trận 6 vai trò ban đầu là *Seed Preset* tạm thời:** Có thể chỉnh sửa ngay trong quá trình vận hành bởi `Super Admin` (hoặc tài khoản được cấp `permission.manage`) trên **cả Web lẫn Mobile**, đồng thời hỗ trợ **tạo thêm vai trò tùy chỉnh mới** (VD: *Tuyển sinh*, *Kế toán*, *Trưởng nhóm chuyên môn*) và gán nhiều vai trò kèm ngày hiệu lực (`effective_from` / `effective_to`) mà không phải sửa code.
3. **Engine cố định 4 mức Scope chuẩn:** `own` (của chính mình), `assigned_class` (lớp/buổi được phân công), `branch` (cơ sở được gán), `org` (toàn tổ chức). `role_permissions` lưu **cặp `(permission_id, max_scope_level)`** để vừa linh hoạt tối đa vừa giúp RLS kiểm tra nhanh, chống rò rỉ chéo scope (cross-scope privilege leak).
4. **Hợp nhất quyền đa vai trò (Union-within-Scope):** Khi 1 người giữ nhiều vai trò, quyền hiệu lực được tính theo **từng cặp `(role_scope, permission)`** — không ghép nhầm quyền của vai trò A với scope của vai trò B.

### 4.2 5 chốt an toàn cứng (System Guardrails — không thể tắt nhầm)

1. **Anti-lockout:** Hệ thống chặn gỡ `permission.manage` / `role.assign` hoặc vô hiệu hóa khỏi `Super Admin` hoạt động cuối cùng của tổ chức.
2. **Cảnh báo quyền nhạy cảm (`is_sensitive = true`):** Bật/tắt quyền liên quan lương, đơn giá, khóa bảng lương, dữ liệu cá nhân/trẻ em, xuất dữ liệu hàng loạt, quản trị tổ chức luôn hiển thị cảnh báo rủi ro rõ ràng trước khi lưu.
3. **Step-up Auth + Audit bất biến:** Mọi thay đổi trên bảng `roles` / `role_permissions` / `user_role_assignments` bắt buộc xác thực lại (mật khẩu hoặc OTP), nhập lý do, và ghi `before_json → after_json` vào `audit_logs` bất biến.
4. **Hiệu lực tức thời (Live Permission Sync):** Khi đổi quyền, `apps/api` tự tăng `permission_version` của vai trò/user, xóa cache phân quyền và phát broadcast event qua Supabase Realtime để Web & Mobile tự tải lại `GET /v1/me/permissions` (ẩn/hiện menu ngay) và API áp dụng quyền mới ngay ở request kế tiếp.
5. **SoD có thể cấu hình an toàn (`policy_settings`):** Mặc định **BẬT** quy tắc *cấm tự duyệt* (nghỉ phép, ngoại lệ điểm danh, điều chỉnh công, bảng lương do chính mình tạo). Nếu tổ chức giai đoạn đầu thiếu nhân sự duyệt, `Super Admin` có thể cấu hình chế độ **`escalate_to_super_admin`** (mặc định khuyến nghị) hoặc **`break_glass_with_audit`** (chỉ dùng khẩn cấp, bắt buộc lý do + cảnh báo tức thời tới Super Admin + gắn cờ kiểm toán đặc biệt).

### 4.3 Cập nhật cấu trúc bảng phân quyền (bổ sung cho `DATABASE_SCHEMA.md`)

- `roles`: thêm `is_system_role`, `is_protected`, `status`, `description`, `permission_version`, `version`.
- `permissions`: thêm `module_code`, `is_sensitive`, `allowed_scopes` (VD: chỉ cho phép `own` / `branch` / `org`), `description_vi`.
- `role_permissions`: `role_id, permission_id, granted_scope [own|assigned_class|branch|org], granted_by, granted_at` (`PK(role_id, permission_id)`).
- `user_role_assignments`: thêm `organization_id`, `status [active|revoked]`, `revoked_by`, `revoked_at`, `revoke_reason`, `CHECK (effective_to IS NULL OR effective_to > effective_from)`.
- **Nhóm permission bổ sung mới:** `leave.*`, `teaching_report.*`, `student.guardian.*`, `student.consent.*`, `student.attendance.*`, `payroll.read_own`, `cms.read`, `cms.edit`, `cms.publish`, `asset.*` (P1), `schedule.acknowledge`, `schedule.swap_request`, `schedule.swap_review`, `attendance.adjustment.submit`, `data.export.employees`, `data.export.students`, `policy.manage`.

### 4.4 Bộ Seed Preset khởi tạo ban đầu (Super Admin tùy chỉnh tự do sau khi chạy)

- **Super Admin:** Toàn quyền cấu hình `org`, phân quyền, audit, cài đặt, CMS/Leads/Reports; quyền lương/khóa lương bật sẵn *(có thể tách riêng sang vai trò `Payroll Approver` bất cứ lúc nào)*.
- **Center Manager:** `branch` scope — cơ sở (read/cập nhật địa điểm), lớp/HV/phụ huynh, lịch rảnh/lịch dạy, duyệt đổi ca/nghỉ phép, duyệt ngoại lệ điểm danh, xem báo cáo giảng dạy, Leads, báo cáo cơ sở *(lương/bảng công duyệt: tắt mặc định, bật khi cần)*.
- **Academic Manager:** `org` scope (thu hẹp về `branch` được nếu muốn) — khóa học/lớp/HV/định biên, lịch rảnh/lịch dạy, báo cáo giảng dạy, đào tạo, `cms.edit` khóa học *(không có lương mặc định)*.
- **HR / Operations:** `org` scope (thu hẹp về `branch` được nếu muốn) — hồ sơ nhân sự & tài liệu, nghỉ phép, duyệt ngoại lệ điểm danh, bảng công (`prepare/submit`), đơn giá & chạy tính lương (`prepare/calculate`); mặc định **chưa bật** `payroll.approve` / `payroll.lock` để đảm bảo SoD.
- **Teacher / Coach:** `own` / `assigned_class` — xem lịch dạy, gửi lịch rảnh, acknowledge, đổi ca, xin nghỉ phép, điểm danh GPS, nộp báo cáo giảng dạy, điểm danh HV & xem SĐT phụ huynh lớp mình *(chỉ read + có audit)*, xem công/phiếu lương đã release (`payroll.read_own`), mượn/báo hỏng kit (P1).
- **Teaching Assistant:** Tương tự Teacher cho các ca hỗ trợ được phân công; mặc định không có quyền quản trị, xếp lịch hay lương người khác.
- **Tách riêng `cms.edit` và `cms.publish`** ngay từ seed để tránh đăng nhầm nội dung/ảnh học viên chưa kiểm duyệt.

---

## Vấn đề 5: Quy tắc Lịch dạy, Đào tạo, Điểm danh & Ngoại lệ (Configurable Policies)

**Trạng thái:** **Đã chốt đầy đủ toàn bộ các mục (5.1 → 5.5)** bởi chủ dự án. *(Các con số ngưỡng vận hành cụ thể vẫn cấu hình động trong hệ thống, không hardcode).*

### 5.1 Trường liên kết dùng chung đa cơ sở (**Đã chốt: Trường hợp 2**)
- Bổ sung bảng nối **`branch_locations(id, organization_id, branch_id, location_id, is_primary_owner, status, effective_from, effective_to)`** (không khóa cứng `locations` vào 1 `branch_id` duy nhất).
- Một trường liên kết (`location_type = 'partner_school'`) chỉ cần khai báo **1 bộ tọa độ GPS / geofence duy nhất**, và có thể cấp quyền sử dụng cho 1 hoặc nhiều cơ sở cùng xếp lịch dạy.
- Trên `teaching_sessions` và `attendance_records` vẫn lưu cả `branch_id` (cơ sở chủ quản buổi học để phân quyền & hạch toán chi phí) và `location_id` (địa điểm thực tế diễn ra buổi học).

### 5.2 Quy tắc Duyệt lịch rảnh (`Availability`) — (**Đã chốt bởi chủ dự án**)
- **Quyền sở hữu & tách quyền nghiêm ngặt:**
  - Chỉ **chính nhân sự (GV/TG)** mới được tạo và chỉnh sửa lịch rảnh của mình (`availability.submit` / `availability.edit_own`).
  - **Quản lý KHÔNG có quyền chỉnh sửa nội dung lịch rảnh của nhân sự** — quản lý chỉ có quyền **Duyệt (`Approve`) hoặc Từ chối (`Reject` kèm lý do)** qua `availability.review` trong đúng phạm vi cơ sở/tổ chức.
- **Cơ chế phiên bản an toàn (Revision-before-Overwrite):**
  - Mọi lịch rảnh mới hoặc **mọi lần sửa đổi lịch rảnh đã được duyệt trước đó** đều ở trạng thái **`pending_review`** (`draft → submitted → approved | rejected | withdrawn`).
  - Bản sửa đổi chỉ chính thức có hiệu lực trên hệ thống **sau khi quản lý duyệt**. Trong lúc chờ duyệt, **bản đã duyệt trước đó vẫn giữ nguyên hiệu lực** (không mất dữ liệu cũ, không âm thầm ghi đè).
  - Sau khi được duyệt, lịch rảnh vẫn là *khung giờ có thể dạy*, **không phải ca dạy chính thức** (chỉ `teaching_sessions` + `session_staff` đã publish mới là ca dạy).
- **5 chế độ duyệt linh hoạt trên cả Web & Mobile (Batch Approval Scopes):**
  - Quản lý có thể duyệt/từ chối sửa đổi lịch rảnh theo:
    1. **Từng buổi / khung giờ đơn lẻ** (`single_entry`)
    2. **Theo tuần** (`week` — trong 1 nhân sự hoặc các đơn trong tuần)
    3. **Theo tháng** (`month`)
    4. **Theo tháng của 1 nhân sự** (`employee_month`)
    5. **Toàn bộ nhân sự** (`all_pending_in_scope` — có lọc theo cơ sở/kỳ và xem tóm tắt số lượng thay đổi trước khi bấm xác nhận)
  - *Lưu ý toàn vẹn & SoD:* Mỗi lần duyệt hàng loạt thực thi trong **1 transaction**, ghi `availability_review_batches` + từng dòng kết quả để truy vết/audit ai duyệt buổi nào, lúc nào; vẫn kiểm tra scope cơ sở và **cấm tự duyệt lịch rảnh của chính mình** (theo quy tắc SoD).
  - API bổ sung: `POST /v1/availability/review-batch` (nhận `review_scope`, bộ lọc hoặc danh sách `entry_ids`, `decision [approve|reject]`, `reason`, `expected_versions`).
- **Xử lý tác động khi sửa lịch rảnh đã có ca dạy:** Nếu nhân sự sửa/rút khung giờ đã duyệt mà trùng với `teaching_sessions` đã phân công sẵn, hệ thống **cảnh báo rõ các buổi dạy bị ảnh hưởng** cho cả nhân sự lẫn quản lý khi duyệt (không tự xóa nhân sự khỏi ca dạy!).

### 5.3 Chính sách cấu hình động (`scheduling_policies` & `attendance_policies`)
Toàn bộ các ngưỡng vận hành **không hardcode**, lưu theo tổ chức (cho phép ghi đè theo cơ sở hoặc loại công việc):
- **Xếp lịch (`scheduling_policies`):** `[Cần chốt con số]` hạn nộp lịch rảnh, hạn `Acknowledge` lịch đã publish, thời gian nghỉ tối thiểu giữa 2 ca, số giờ dạy tối đa/ngày.
- **Lịch lặp lại:** Bổ sung `availability_recurrence_rules` và `session_recurrence_rules` để sinh chuỗi buổi dạy cho khóa 12–24 buổi nhanh chóng (vẫn kiểm tra xung đột từng buổi).
- **Định biên nhân sự (`course_staffing_requirements`):** Cấu hình số lượng GV/TG tối thiểu theo khóa học (hoặc theo sĩ số) để phục vụ cảnh báo `FR-SCH-005`.
- **Chống trùng lịch thống nhất:** Duy trì bảng/trigger đồng bộ **`employee_busy_slots`** gom *buổi dạy (`session_staff`)*, *đào tạo (`training_participants` + facilitator)*, và *nghỉ phép đã duyệt (`leave_requests`)* — dùng `pg_advisory_xact_lock` + kiểm tra overlap an toàn trên PostgreSQL.
- **Điểm danh (`attendance_policies`):** `[Cần chốt con số]` khung giờ mở check-in trước ca, ngưỡng đi muộn/về sớm, bán kính geofence mặc định, ngưỡng `max_accepted_accuracy_m`, cờ bật QR xoay vòng theo địa điểm, số giờ sau kết thúc ca để tự động gắn cờ **`Missing Check-out`** đưa vào hàng chờ duyệt (không tự bịa giờ ra).

### 5.4 Báo cáo giảng dạy & Nhật ký học tập học sinh (**Đã chốt bởi chủ dự án**)
- **Bài học đặt sẵn trên buổi dạy (`teaching_sessions`):**
  - Bổ sung tham chiếu bài học do quản lý đặt trước khi xếp lịch (`course_lesson_id [nullable]` / `planned_lesson_title` / `planned_lesson_notes`).
- **Báo cáo giảng dạy (`teaching_reports`) — tinh gọn, bỏ nhập tay `topics_covered`:**
  - `completion_status` (Trạng thái hoàn thành buổi học so với bài đã giao)
  - `notes` (Ghi chú buổi học)
  - `issues` (Sự cố / vấn đề phát sinh: thiếu kit, thiết bị hỏng, phòng học…)
  - Đính kèm ảnh/tài liệu minh chứng qua bảng **`teaching_report_media`** (private storage + strip EXIF GPS)
  - **Không** còn trường `topics_covered` (vì nội dung bài dạy đã được quản lý đặt sẵn trên `teaching_sessions`).
- **Nhật ký học tập học sinh (`student_learning_logs`) — bật theo từng lớp:**
  - Thêm cờ cấu hình **`requires_student_learning_log`** trên `courses` (mặc định) và ghi đè được trên từng `classes` — chỉ những lớp được bật mới hiển thị & nhắc viết nhật ký học tập cho học sinh.
  - Bảng dữ liệu: `student_learning_logs(id, organization_id, branch_id, class_id, session_id, student_id, note, skill_tags [nullable], media_paths [json/table], status [draft|submitted|reviewed], submitted_by_employee_id, submitted_at, reviewed_by, reviewed_at, version, created_at, updated_at)` — **`UNIQUE(session_id, student_id)`**.
  - Nếu có gắn ảnh học viên để dùng lại ra ngoài/public CMS, hệ thống vẫn kiểm tra bắt buộc **`guardian_consents (media_public = granted)`**.
  - Quyền bổ sung: `student.learning_log.write`, `student.learning_log.read`, `student.learning_log.review`.
  - Parity Web ↔ Mobile: GV/TG viết nhanh từng học viên theo mẫu thẻ trên điện thoại (chụp ảnh trực tiếp sản phẩm Robotics) hoặc dạng bảng trên Web.
- **Trách nhiệm nộp chung theo buổi học (1 người hoàn thành là đủ):**
  - Cả báo cáo giảng dạy (`UNIQUE(session_id)` thay vì `(session_id, employee_id)`) lẫn nhật ký học tập học sinh (`UNIQUE(session_id, student_id)`) chỉ cần **1 giáo viên/nhân sự phụ trách lớp hoàn thành là hợp lệ cho cả buổi**.
  - Lưu rõ `submitted_by_employee_id` và `last_edited_by` + `version` (optimistic locking) để các GV/TG cùng lớp thấy ngay trạng thái *"Đã hoàn thành bởi..."* tránh làm trùng.
- **Chính sách nhắc nhở & khấu trừ theo mốc thời gian (Cấu hình động):**
  - Mốc mặc định ban đầu (tính từ thời điểm kết thúc buổi dạy `teaching_sessions.ends_at` theo `server_timestamp`):
    - **Quá 12 giờ** chưa hoàn thành → khấu trừ **50%** buổi dạy.
    - **Quá 24 giờ** chưa hoàn thành → khấu trừ **100%** buổi dạy.
  - **Nhắc nhở tự động trước mỗi mốc 1 giờ** (mặc định ở mốc **11h** và **23h** sau khi kết thúc buổi dạy) tới toàn bộ giáo viên phụ trách lớp/buổi đó *(chỉ gửi khi chưa hoàn thành; job nền trong `apps/api` chống gửi trùng)*.
  - **Tất cả mốc thời gian, thời gian báo trước và tỷ lệ khấu trừ đều cấu hình động** qua bảng `report_compliance_policies` & `report_penalty_tiers(id, policy_id, tier_order, overdue_minutes, reminder_lead_minutes, deduction_percent, active)` — **không hardcode**.
  - **Bảng theo dõi tuân thủ & miễn trừ kiểm toán:** Bảng `session_report_compliance(id, organization_id, branch_id, session_id, policy_version, status [pending|completed_on_time|completed_tier_1|completed_tier_2|waived], completed_at, applied_tier_id, deduction_percent_snapshot, waived_by, waived_reason, waived_at)` + `session_report_notifications_sent` (chống gửi trùng).
  - *Cơ chế an toàn bắt buộc:* Cho phép quản lý được phân quyền **miễn/điều chỉnh khấu trừ (waive)** khi có sự cố hệ thống hoặc lý do chính đáng (bắt buộc nhập lý do + audit log). **Lưu ý pháp lý:** cần cố vấn pháp lý/kế toán VN rà soát cách hạch toán khoản khấu trừ này trên hợp đồng/quy chế (ví dụ cấu trúc như thưởng/KPI hoàn thành buổi dạy hay khoản khấu trừ lương) trước khi áp dụng chính thức.
  - **5.4a & 5.4b (Đã chốt bởi chủ dự án):**
    - **Đối tượng áp dụng mức khấu trừ (`5.4a`):** Cấu hình được theo `assignment_role` trong `report_penalty_tiers` (VD: chỉ GV chính, hoặc cả GV chính & Trợ giảng).
    - **Điều kiện hoàn thành nhật ký học tập (`5.4b`):** Chỉ bắt buộc hoàn thành đủ cho **các học viên có mặt** trong buổi học đó (`student_attendance.status = 'present'`, hoặc `late` nếu thực tế có tham dự — chốt chi tiết ở enum).

### 5.5 Đổi ca / Dạy thay (`4a`), Quên check-out (`4b`), Đào tạo Online (`4c`) — **Đã chốt toàn bộ**
- **Báo cáo giảng dạy ↔ Bảng công:** Đã chốt theo cơ chế mốc 12h (trừ 50%) / 24h (trừ 100%) cấu hình động ở Mục 5.4.
- **Đổi ca / Dạy thay (`schedule_change_requests` — Đã chốt `4a`):**
  - **Danh sách gợi ý nhân sự khi GV A tạo yêu cầu:** Hệ thống hiển thị rõ 2 nhóm:
    1. **Nhân sự rảnh khung giờ đó:** có lịch rảnh đã được duyệt (`approved`), không trùng `employee_busy_slots` (ca dạy / đào tạo / nghỉ phép), kèm badge cơ sở và kỹ năng phù hợp.
    2. **Nhân sự không rảnh:** vẫn hiển thị trong nhóm riêng kèm lý do ngắn gọn (*trùng ca khác*, *chưa đăng ký rảnh*, *đang nghỉ phép*) để GV A / Quản lý nắm thông tin khi cần liên hệ hỗ trợ. *(Bảo mật: không lộ chi tiết lớp/dữ liệu cá nhân của nhân sự không rảnh ngoài phạm vi được phép — chỉ hiện trạng thái bận/lý do chung).*
  - **Luồng xác nhận 2 bước:** `GV A gửi đề xuất GV B` → trạng thái **`pending_replacement_consent`** + thông báo tới **GV B xác nhận** → khi GV B bấm **Đồng ý** → trạng thái **`pending_manager_approval`** + thông báo tới **Quản lý duyệt** → Quản lý duyệt → đổi phân công *atomic* trong DB + thông báo cả 2. *(Nếu GV B từ chối → chuyển `replacement_declined`, thông báo GV A chọn người khác hoặc đẩy quản lý hỗ trợ).*
  - **Lưu trữ, thống kê & giới hạn số lần điều chỉnh nhân sự (`swap_quota_policies`):**
    - Toàn bộ số buổi/lần điều chỉnh nhân sự đều được **lưu lại và thống kê** theo nhân sự, cơ sở, tháng/quý/năm (`staff_adjustment_logs` / dashboard báo cáo).
    - **Chính sách giới hạn cấu hình động (`swap_quota_policies`):** Cấu hình được `period_type [month|quarter|year]`, `max_adjustments`, và hành vi khi vượt giới hạn (`block_request` | `allow_with_warning` | `allow_with_penalty` kèm mô tả cảnh cáo/mức khấu trừ cấu hình động).
    - Bổ sung cờ **`exempt_from_quota`** (miễn tính vào giới hạn,VD sự cố bất khả kháng/y tế) do quản lý được phân quyền bật kèm lý do bắt buộc + audit log.
    - **Lưu ý pháp lý:** Tương tự mục 5.4, mọi khoản khấu trừ tài chính (nếu áp dụng) cần cố vấn pháp lý/kế toán VN rà soát cách thể hiện trong hợp đồng/quy chế.
  - **API bổ sung:** `GET /v1/sessions/{id}/replacement-candidates`, `POST /v1/change-requests/{id}/replacement-respond`, `GET/PUT /v1/policies/swap-quota`, `GET /v1/reports/staff-adjustments`.
- **Quên check-out (`4b` — Đã chốt: Có):** Sau khoảng thời gian cấu hình trong `attendance_policies` kể từ `ends_at`, job nền tự động gắn cờ **`Missing Check-out`** (giữ `check_out_at = NULL`, **tuyệt đối không tự bịa giờ ra**), thông báo cho nhân viên giải trình và đưa vào hàng chờ duyệt ngoại lệ.
- **Hủy buổi / Dạy bù:** Buổi dạy hủy không bị xóa cứng; lưu `status = 'cancelled'`, lý do hủy, và cờ `payroll_treatment` theo chính sách được cấu hình (`[Cần chốt chính sách]` trả 0% / hỗ trợ một phần / 100%). Buổi dạy bù liên kết `make_up_of_session_id` (nullable) để truy vết rõ.
- **Đào tạo nội bộ Online (`4c` — Đã chốt: Có):** `training_events` có trường `delivery_mode [in_person|online|hybrid]`; nếu `online` thì **bỏ qua kiểm tra GPS**, điểm danh qua xác nhận của người tổ chức (`facilitator` / HR / AM).
- **Snapshot điểm danh bất biến:** `attendance_records` lưu cố định `location_lat_snapshot`, `location_lng_snapshot`, `geofence_radius_snapshot_m`, `max_accuracy_snapshot_m`, `computed_distance_m`, `policy_version`, `client_platform`. Mọi lần bấm check-in/out được ghi thành dòng bất biến trong `attendance_events`; ngoại lệ/sửa đổi luôn đi qua bản ghi điều chỉnh riêng có lý do & audit.

---

## Vấn đề 6: Bảng công, Tính lương, Khóa lương & Phiếu lương (Payslip)

**Trạng thái:** **Đã chốt đầy đủ toàn bộ (6.1 → 6.4)** bởi chủ dự án.

### 6.1 Cơ chế tính lương kết hợp đa thành phần (**Đã chốt bởi chủ dự án**)
- Hỗ trợ đầy đủ **4 hình thức** đồng thời:
  1. **Lương cứng theo tháng (`monthly`)**
  2. **Theo giờ (`hourly`)**
  3. **Theo buổi (`per_session`)**
  4. **Phụ cấp / Trợ cấp / Thưởng / Khấu trừ (`allowance` | `bonus` | `deduction`)**
- **1 nhân sự có thể kết hợp nhiều `pay_rate_rules` hiệu lực cùng lúc** (Hybrid Pay Profile), hỗ trợ điều kiện kích hoạt thực tế:
  - **Ngày làm chuẩn & ngày nghỉ (`standard_workdays`):** Ví dụ GV cố định làm T2–T6, nghỉ T7–CN (lưu trên `pay_profiles` hoặc lịch làm việc nhân sự).
  - **Phụ cấp/trợ cấp điều động ngày nghỉ (`day_type_scope`):** `[workday | weekend | holiday | any]` — dạy vào T7/CN hoặc ngày lễ tự động kích hoạt dòng phụ cấp/đơn giá riêng.
  - **Định mức giờ/buổi chuẩn & phụ cấp vượt định mức (`quota_threshold_type`):** `[none | monthly_hours | monthly_sessions]` — vượt quá số giờ/buổi đã bao gồm trong lương cứng sẽ tự động sinh dòng phụ cấp vượt giờ (`over_quota_rate`).
  - **Liên kết khấu trừ tuân thủ (từ Vấn đề 5):** Các buổi bị quá hạn báo cáo/nhật ký học tập (`session_report_compliance` — 12h/50%, 24h/100%, trừ khi `waived`) và điều chỉnh vượt hạn mức (`swap_quota_policies`, trừ khi `exempt_from_quota`) sinh **dòng điều chỉnh riêng minh bạch** trên `payroll_item_lines` kèm `source_reference` để nhân sự và kế toán kiểm tra từng đồng.
- **Toàn vẹn tài chính bắt buộc:**
  - Tiền tệ VND lưu **`bigint`** (không dùng 32-bit `integer`).
  - Thời lượng công lưu **`duration_minutes` (integer)**; quy tắc làm tròn lưu tường minh trong snapshot.
  - Đổi `payroll_runs.scope_json` thành **`scope_type [org|branch]` + `scope_branch_id [nullable]`**.
  - Thêm bảng nối **`payroll_run_inputs(payroll_run_id, timesheet_entry_id)`** kèm ràng buộc DB chống tính trùng 1 buổi/dòng công vào 2 kỳ lương.
  - Sau khi `Locked`, trigger DB chặn mọi `UPDATE`/`DELETE` trên `payroll_runs`, `payroll_items`, `payroll_item_lines`, `payroll_run_inputs`; sửa sau khóa **bắt buộc tạo `adjustment_run`**.

### 6.2 Thuế TNCN, Bảo hiểm & Điều chỉnh Kế toán (**Đã chốt: Linh động**)
- **Không hardcode** biểu thuế TNCN hay tỷ lệ BHXH/BHYT/BHTN trong code.
- Hỗ trợ kế toán / HR có quyền **nhập tay hoặc import (CSV/XLSX)** các khoản thuế, bảo hiểm, khấu trừ, thưởng, truy thu/truy lĩnh đã được kiểm tra vào từng kỳ lương (`Draft` / `Calculated` / `In Review`), bắt buộc ghi rõ: `component_code`, số tiền (`bigint`), `reason`, người nhập, thời điểm, và audit log. Khi bảng lương `Locked`, các dòng này bị đóng băng cùng snapshot.

### 6.3 Tách bước Khóa bảng lương (`Locked`) và Phát hành phiếu lương (`Released`) (**Đã chốt: Có tách**)
- Lifecycle bảng lương: `Draft → Calculated → In Review → Approved → Locked → Exported` (bổ sung nhánh `Returned`, `Cancelled` và `Adjustment Run` sau khóa).
- **Bảng `payslips` riêng biệt:** `payroll_runs.locked_at` **chỉ khóa số liệu** (nhân viên chưa xem được). Khi HR/Admin đối soát cuối cùng xong sẽ bấm **"Phát hành phiếu lương"** (`POST /v1/payroll-runs/{id}/release-payslips`) → ghi `released_at`, `released_by` và gửi thông báo cho nhân viên xem phiếu lương qua `payroll.read_own` trên cả Web & Mobile.

### 6.4 Hạch toán chi phí đa cơ sở & Khiếu nại bảng công (**Đã chốt: Có cả 2**)
- **6.4a (Đã chốt: Có):** Gắn `branch_id` trên từng dòng công (`timesheet_entries`) và từng dòng lương (`payroll_item_lines`) để báo cáo chính xác chi phí nhân sự theo cơ sở phát sinh buổi dạy, trong khi nhân viên vẫn nhận 1 phiếu lương tổng hợp thống nhất mỗi kỳ. *(Với lương cứng `monthly` hoặc phụ cấp cấp tổ chức, gắn `home_branch_id` hoặc cấu hình tỷ lệ phân bổ sau nếu cần).*
- **6.4b (Đã chốt: Có):** Bổ sung bảng `timesheet_disputes(id, organization_id, branch_id, timesheet_entry_id, employee_id, reason, attachment_path [nullable], status [submitted|under_review|resolved_adjusted|rejected], reviewed_by, reviewed_at, reviewer_note, version, created_at, updated_at)` cho phép nhân viên xem bảng công nháp và gửi **báo sai lệch** trước khi khóa công/tính lương trên cả Web & Mobile. *(Áp dụng quy tắc SoD: không tự duyệt khiếu nại của chính mình).*

---

## Vấn đề 7: Chuẩn hóa Database v2, Hạ tầng, Bảo mật & Tài liệu

**Trạng thái:** **Đã chốt đầy đủ toàn bộ (7.1A, 7.2A, 7.3A)** bởi chủ dự án. — **HOÀN TẤT 7/7 VẤN ĐỀ KIẾN TRÚC.**

### 7.1 Hạ tầng Hosting & Lưu trữ ảnh/video nặng (**Đã chốt: 7.1A**)
- **Cơ sở dữ liệu, Auth & Realtime:** **Supabase** tại vùng **Singapore (`ap-southeast-1`)** *(gần Việt Nam, độ trễ thấp; cần cố vấn pháp lý VN rà soát nghĩa vụ bảo vệ/chuyển dữ liệu xuyên biên giới)*.
- **Backend API:** **`apps/api`** (Option B — Modular Monolith Node/TS) deploy cùng khu vực Singapore để tối ưu tốc độ truy vấn DB.
- **Lưu trữ file nặng (ảnh điểm danh, ảnh/video dự án Robotics, tài liệu nhân sự, file PDF/XLSX xuất lương):** **Cloudflare R2** (tương thích chuẩn S3, **$0 phí băng thông xem/tải**, có 10 GB miễn phí/tháng) thông qua lớp **Storage Adapter** trong `apps/api` để cấp **signed URL ngắn hạn** theo đúng quyền user *(giữ nguyên khả năng đồng bộ/sao lưu dài hạn sang Google Drive/OneDrive của công ty ở giai đoạn sau — P1/P2)*.
- **Tối ưu chi phí & riêng tư:** Tự nén ảnh (WebP/JPEG) + **xóa EXIF GPS cá nhân** trước khi lưu; video giới thiệu dài trên website công khai khuyến nghị nhúng YouTube; đặt chính sách thời hạn lưu trữ (`retention`) cho ảnh điểm danh học viên cũ.

### 7.2 Chính sách xác thực 2 lớp (MFA) (**Đã chốt: 7.2A**)
- **Bắt buộc (`P0`)** bật MFA (TOTP / Authenticator) đối với `Super Admin` và mọi tài khoản giữ các quyền nhạy cảm: `permission.manage`, `role.assign`, `payroll.approve`, `payroll.lock`.
- **Tùy chọn** đối với giáo viên/trợ giảng và các vai trò còn lại (có thể bật thêm nếu muốn).

### 7.3 Chuẩn hóa Database v2 & Bảo mật bắt buộc
- Chuẩn hóa `organization_id` xuyên suốt bảng con và `branch_id` tại nơi phát sinh công việc.
- Bật **PostGIS** (`geography(Point, 4326)`); thay polymorphic FK bằng cột FK nullable tường minh + `CHECK (num_nonnulls(...) = 1)`.
- Tách **`employee_private_profiles`** (cột nhạy cảm HR/ngân hàng/CCCD) và **`cms_team_profiles`** (hiển thị public có consent) khỏi bảng `employees`.
- Bổ sung bảng hạ tầng: `idempotency_keys`, `device_tokens`, `notification_preferences`, `data_export_logs`, `app_version_policies`.
- Khóa bất biến `audit_logs`, `attendance_events`, `schedule_revisions`, và bảng lương đã khóa bằng `REVOKE UPDATE/DELETE` + DB trigger.
- Thu hồi quyền tức thời khi khóa tài khoản (`is_active_user()` trong RLS/API + revoke Auth session + ngắt Realtime), sanitize CSV/Excel formula injection, và bật PII scrubbing trên công cụ error monitoring.

### 7.4 Đồng bộ tài liệu (**Đã chốt: 7.3A**)
- Đã được chủ dự án phê duyệt **cập nhật đồng bộ toàn bộ tài liệu chuẩn trong `docs/`** lên **v2.0-baseline** và tạo thư mục **`docs/adr/`** lưu các quyết định kiến trúc.
- **Không** tự ý xóa/di chuyển 2 file gốc trùng nhau (`MASTER_SPECIFICATION.md`, `STEM_ROBOTICS_MASTER_SPECIFICATION.md`) cho đến khi chủ dự án cho phép riêng.






