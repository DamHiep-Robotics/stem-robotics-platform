# PROJECT ARCHITECTURE REVIEW — STEM Robotics Management Platform

**Vai trò thực hiện:** Senior Software Architect, Product Architect & Technical Lead  
**Ngày đánh giá:** 2026-12-22  
**Phiên bản tài liệu được review:** `1.0-draft` (ngày `2026-12-22`)  
**Trạng thái:** Đánh giá kiến trúc trước giai đoạn lập trình (Pre-Implementation Review) — **chưa thay đổi bất kỳ tài liệu gốc, code hay database nào.**

> [!NOTE]
> **Đính chính đồng bộ tài liệu (2026-12-23):**
> 1. **Nguồn sự thật duy nhất:** `MASTER_SPECIFICATION.md` là bản chuẩn duy nhất; bản trùng lặp `STEM_ROBOTICS_MASTER_SPECIFICATION.md` đã được đánh dấu loại bỏ.
> 2. **Danh mục file thực tế:** Một số file lẻ (`PROJECT_OVERVIEW.md`, `SRS.md`, `ROLE_PERMISSION_MATRIX.md`, `WORKFLOWS.md`, `UI_UX_GUIDELINES.md`, `TEST_PLAN.md`) hiện nằm gộp trong `MASTER_SPECIFICATION.md` thay vì tồn tại thành file riêng.
> 3. **Số lượng mã quyền (RBAC):** Danh mục khởi tạo trong đặc tả hiện liệt kê **44 mã quyền** (không phải 54). Khi đối chiếu phân quyền, luôn trích dẫn trực tiếp tên mã quyền.
> 4. **Phạm vi Mobile vs Web (điều chỉnh thực tế):** Thay vì ép 100% cả 16 phân hệ quản trị lên Mobile ngay từ đầu, mục tiêu parity được điều chỉnh thành **parity theo vai trò & luồng cốt lõi** (lịch dạy, lịch rảnh, điểm danh GPS/ngoại lệ, đổi ca, thông báo, phê duyệt cơ bản). Các màn quản trị nặng (CMS, cấu hình lương, báo cáo mật độ cao) ưu tiên Admin Web ở giai đoạn đầu trừ khi chủ dự án yêu cầu ngược lại.

> [!IMPORTANT]
> Báo cáo này được lập theo đúng nguyên tắc: không tự ý thay đổi kiến trúc đã phê duyệt, không tự suy đoán quy tắc nghiệp vụ chưa xác nhận, không viết code, không tạo/chạy Database Migration, và không sửa/xóa tài liệu hiện có.

---

## Danh mục tài liệu đã đọc và đối chiếu

| Tài liệu | Dung lượng | Ghi chú đối chiếu |
|---|---:|---|
| `README.md` | 2,478 B | Điểm vào dự án; chưa liệt kê `MASTER_SPECIFICATION.md` và `STEM_ROBOTICS_MASTER_SPECIFICATION.md` |
| `MASTER_SPECIFICATION.md` | 45,304 B | Bản gộp toàn bộ tài liệu trong `docs/` (SHA-256: `63F3AD52...888`) |
| `STEM_ROBOTICS_MASTER_SPECIFICATION.md` | 45,304 B | **Trùng khớp 100% theo byte/SHA-256** với `MASTER_SPECIFICATION.md` |
| `docs/PROJECT_OVERVIEW.md` | 3,514 B | Mục tiêu, phạm vi, non-goals, bề mặt sản phẩm |
| `docs/SRS.md` | 8,977 B | Yêu cầu chức năng (FR) và phi chức năng (NFR) |
| `docs/ARCHITECTURE.md` | 4,273 B | Kiến trúc tổng thể, stack, monorepo |
| `docs/ROLE_PERMISSION_MATRIX.md` | 3,741 B | 6 vai trò, 54 permissions, scope & SoD |
| `docs/WORKFLOWS.md` | 3,713 B | 9 quy trình nghiệp vụ cốt lõi |
| `docs/DATABASE_SCHEMA.md` | 6,687 B | Mô hình dữ liệu logic (~37 bảng) |
| `docs/ATTENDANCE_PAYROLL_RULES.md` | 4,105 B | Quy tắc điểm danh GPS, bảng công, tính lương |
| `docs/API_CONTRACT.md` | 2,799 B | Khung REST API (~32 endpoints đề xuất) |
| `docs/UI_UX_GUIDELINES.md` | 2,259 B | Sitemap public web, menu admin web, bottom tabs mobile |
| `docs/TEST_PLAN.md` | 2,424 B | Chiến lược kiểm thử và release gates |
| `docs/AGENTS.md` | 3,345 B | Quy tắc phối hợp agent và thứ tự triển khai |
| `docs/OPEN_DECISIONS.md` | 2,643 B | Các quyết định nghiệp vụ/kỹ thuật còn mở (mục A–G) |

---

## 1. Executive Summary

### Kết luận tổng quan

Bộ tài liệu hiện tại có **nền tảng tư duy sản phẩm và bảo mật rất tốt** đối với một nền tảng quy mô 20–50 nhân sự, đa cơ sở: lựa chọn *modular monolith*, nguyên tắc *default-deny*, *RBAC + Scope*, *audit trail*, tách bạch *bằng chứng điểm danh – công được duyệt – bảng lương bất biến*, và không tự bịa quy tắc pháp lý/thuế/lương.

Tuy nhiên, **hệ thống CHƯA SẴN SÀNG để bắt đầu lập trình (NOT READY FOR IMPLEMENTATION)** do tồn tại **4 nhóm vấn đề nghiêm trọng (Blocker)** cần được thống nhất trước:

1. **Mâu thuẫn trực tiếp với yêu cầu bắt buộc “100% Feature Parity giữa Web và Mobile”:** Toàn bộ bộ tài liệu hiện tại (`PROJECT_OVERVIEW.md`, `ARCHITECTURE.md`, `UI_UX_GUIDELINES.md`, `SRS.md`, `WORKFLOWS.md`, `AGENTS.md`, `TEST_PLAN.md`) đang thiết kế **Mobile App bị cắt giảm chức năng**, chỉ phục vụ tác vụ cá nhân của giáo viên/trợ giảng (5 bottom tabs), trong khi **Admin Web có tới 16 phân hệ quản trị** (bao gồm Nhân sự, Khóa học, Lớp học, Bảng công, Tính/Duyệt/Khóa lương, CMS, Leads/CRM, Assets, Báo cáo, Audit).
2. **Chiến lược API & Backend Layer chưa đủ rõ để dùng chung cho Web và Mobile:** Tài liệu dùng đồng thời ngôn ngữ REST API (`API_CONTRACT.md`), Supabase Edge Functions (`supabase/functions`) và trực tiếp Supabase client/RLS (`ARCHITECTURE.md`), nhưng chưa chốt một **Single Shared API Layer** duy nhất, cũng chưa giải quyết cơ chế đồng bộ thời gian thực, kiểm soát xung đột đồng thời (optimistic locking), và quy trình xuất file/preview dùng chung giữa Web và Mobile.
3. **Lỗ hổng & thiếu đồng nhất trong Database Schema và Phân quyền:**
   - Thiếu `organization_id` / `branch_id` trên nhiều bảng con → tăng độ phức tạp và rủi ro hiệu năng/bảo mật cho RLS.
   - Ràng buộc chống trùng lịch (`EXCLUDE USING gist`) không thể đặt trực tiếp giữa `session_staff` và `teaching_sessions` nếu không có cấu trúc thời gian chuẩn hóa hoặc trigger + khóa giao dịch.
   - Thiếu snapshot dữ liệu geofence tại thời điểm chấm công, thiếu `branch_id` để hạch toán chi phí đa cơ sở, thiếu bảng quản lý cấu hình chính sách điểm danh/ca làm, nghỉ phép, định biên giáo viên–trợ giảng, lịch lặp lại, điểm danh học viên, phụ huynh & đồng ý sử dụng hình ảnh, idempotency keys, device tokens, release payslips, và module **Assets** (có trên menu Web nhưng biến mất ở mọi tài liệu khác).
   - Chưa có ma trận mặc định `6 vai trò × từng permission × scope`.
4. **Quy tắc nghiệp vụ cốt lõi chưa chốt (`OPEN_DECISIONS.md`):** Cách tính lương (tháng/giờ/buổi/hỗn hợp), chính sách phụ cấp/OT/hủy ca/dạy thay, quy tắc làm tròn, phạm vi BHXH/thuế TNCN, quyền duyệt ngoại lệ khi cơ sở nhỏ chỉ có 1 quản lý, và phạm vi **Assets** / **Leave** / **Student Attendance**.

### Điểm đánh giá mức độ sẵn sàng theo từng trụ cột

| Trụ cột | Mức độ sẵn sàng | Đánh giá ngắn gọn |
|---|---|---|
| Định hướng sản phẩm & Non-goals | **Cao (8/10)** | Rõ ràng, thực tế cho giai đoạn đầu 20–50 nhân sự |
| Feature Parity (Web vs Mobile) | **Thấp (3/10)** | Mâu thuẫn trực tiếp với yêu cầu bắt buộc 100% parity |
| Kiến trúc kỹ thuật & Tích hợp Backend/API | **Trung bình (5.5/10)** | Stack hợp lý nhưng ranh giới API, Realtime, Export, Offline chưa chốt |
| Database Schema & Toàn vẹn nghiệp vụ | **Trung bình (5.5/10)** | Bao phủ luồng chính nhưng thiếu nhiều bảng/constraint/snapshot quan trọng |
| RBAC, Bảo mật & Quyền riêng tư | **Khá (6.5/10)** | Nguyên tắc rất tốt nhưng thiếu ma trận chi tiết, revocation, Column-level isolation, CSV injection |
| Quy trình nghiệp vụ (Workflows) | **Trung bình (6/10)** | Luồng happy-path tốt; thiếu luồng hủy/dạy bù, nghỉ phép, tranh chấp công, payroll reversal, CRM follow-up |
| Chiến lược Kiểm thử & Vận hành | **Trung bình (5.5/10)** | Thiếu Parity E2E tests, concurrency tests, realtime/offline tests, observability & DR chi tiết |
| Vệ sinh tài liệu (Doc Hygiene) | **Trung bình (6/10)** | Trùng lặp 2 file Master Spec, module `Assets` chỉ xuất hiện ở 1 chỗ |

---

## 2. Current Architecture Assessment

### 2.1 Điểm mạnh của kiến trúc hiện tại

- **Modular Monolith là quyết định đúng đắn:** Với quy mô 20–50 nhân sự và đa cơ sở giai đoạn đầu, tránh microservices giúp giảm chi phí hạ tầng, vận hành, distributed transaction và tăng tốc độ phát triển.
- **Stack đồng nhất TypeScript (Next.js + React Native/Expo + Supabase/PostgreSQL):** Dễ chia sẻ `types`, `validation` (Zod), `business-rules` thuần túy và tối ưu nguồn lực bảo trì.
- **Tư duy dữ liệu & audit tốt:** UUID, `timestamptz` (UTC), tiền tệ lưu integer VND (cần nâng lên `bigint` — xem mục 5), soft archive, tách bạch attendance evidence – timesheet – payroll snapshot, bất biến sau khi khóa bảng lương.
- **Tư duy bảo mật đa lớp:** Auth + Server-side validation + PostgreSQL RLS + audit log + separation of duties (SoD) + nguyên tắc GPS không thay thế xác thực danh tính và không theo dõi liên tục.
- **Cấu trúc Monorepo hợp lý:** Phân tách `apps/*` và `packages/*` phù hợp với chiến lược dùng chung hợp đồng dữ liệu.

### 2.2 Đánh giá từng lớp kiến trúc

```mermaid
flowchart TB
    subgraph Clients["Client Surfaces"]
        PW["Public Website (Next.js SSR/SEO)"]
        AW["Admin Web (Next.js App Router)"]
        MA["Mobile App (React Native + Expo)"]
    end

    subgraph Shared["Shared Packages (Monorepo)"]
        PT["packages/types & validation"]
        PB["packages/business-rules (pure logic)"]
        PU["packages/ui & design-tokens"]
        PA["Chưa có: packages/api-client"]
    end

    subgraph Backend["Supabase Platform (Ranh giới API còn mơ hồ)"]
        SA["Supabase Auth"]
        PG["PostgreSQL + RLS"]
        EF["Edge Functions / REST API?"]
        ST["Supabase Storage"]
        RT["Realtime"]
        CR["Scheduled Jobs (Cron)"]
    end

    PW -->|"Public read / Lead POST"| Backend
    AW -->|"Authenticated"| Backend
    MA -->|"Authenticated (Đang thiếu module quản trị)"| Backend
    AW -.-> Shared
    MA -.-> Shared
```

| Lớp | Đánh giá | Vấn đề cần làm rõ / rủi ro |
|---|---|---|
| **Frontend Web (`public-web` & `admin-web`)** | Hợp lý với Next.js + TypeScript | Chưa chốt rõ dùng App Router hay Pages Router, chiến lược SSR/ISR/Cache invalidation cho `public-web` khi CMS publish; chưa có cảnh báo không đặt business mutation độc quyền trong Next.js Server Actions (sẽ phá vỡ parity với Mobile). |
| **Mobile App (`apps/mobile`)** | Hợp lý với React Native + Expo + TypeScript | **Lệch lớn về phạm vi.** Chưa định nghĩa kiến trúc điều hướng cho 16+ phân hệ quản trị, cơ chế xem bảng dữ liệu rộng/lịch đa ngày, trình soạn thảo CMS, xuất/chia sẻ PDF/XLSX/CSV, deep linking đồng nhất với Web, và chiến lược OTA update (EAS Update). |
| **Backend & API Layer** | **Điểm mờ lớn nhất** | `ARCHITECTURE.md` đề cập `supabase/functions` + "Server-side functions/API", còn `API_CONTRACT.md` mô tả REST API chuẩn (`/me`, `/payroll-runs/{id}/calculate`, pagination, idempotency key, error envelope). Chưa chốt sẽ triển khai bằng **Supabase Edge Functions**, **PostgreSQL RPC (`SECURITY DEFINER`)**, hay **một Backend API service riêng (Node/TS)**; cũng chưa có `packages/api-client` dùng chung cho Web & Mobile. |
| **Database (PostgreSQL)** | Lựa chọn rất tốt cho dữ liệu giao dịch tài chính/lịch | Thiếu mô hình PostGIS (`geography`) cho tính khoảng cách địa lý; thiếu chuẩn hóa `organization_id`/`branch_id` cho RLS; ràng buộc chống trùng lịch chưa khả thi trực tiếp trên cấu trúc hiện tại (chi tiết mục 5). |
| **Authentication** | Supabase Auth phù hợp | Chưa chốt lưu trữ phiên trên Web (HttpOnly cookie SSR vs localStorage) vs Mobile (`expo-secure-store` + refresh rotation), PKCE flow, vô hiệu hóa token tức thời khi nhân sự nghỉ việc (`inactive`/`terminated`), và chính sách MFA cho vai trò nhạy cảm. |
| **Authorization & RBAC** | Thiết kế khái niệm mạnh (RBAC + Scope + Effective Date + SoD) | Chưa có bảng ma trận permission mặc định cho 6 vai trò; chưa rõ thứ tự ưu tiên giữa multi-role / overlapping effective dates / deny override; chưa giải quyết bài toán SoD khi cơ sở nhỏ chỉ có 1 người giữ vai trò duyệt. |
| **Realtime** | Chưa đủ chi tiết | Mới chỉ ghi "selected schedule/notification updates". Chưa xác định kênh realtime cho đồng bộ Web↔Mobile trên điểm danh, review queue, bảng công, trạng thái bảng lương, số lượng thông báo chưa đọc, và cơ chế xử lý xung đột sửa đổi đồng thời (optimistic locking). |
| **Storage** | Supabase Storage phù hợp | Chưa thiết kế cấu trúc bucket (public CMS media vs private HR docs / student media / payroll exports / teaching report attachments), chính sách signed URL TTL, giới hạn kích thước/MIME, xử lý ảnh (nén/resize + **xóa EXIF GPS cá nhân**), và cleanup file mồ côi. |
| **Notification** | Thiếu thiết kế kiến trúc | Chưa chọn nhà cung cấp Push (Expo Push Service vs trực tiếp FCM/APNs), Email provider (Resend/SES/SMTP), hàng đợi retry/dead-letter khi gửi lỗi, deduplication, và preference người dùng theo từng kênh (in-app / push / email). |
| **Security** | Định hướng tốt | Cần bổ sung chi tiết chống giả lập/mock GPS (mức cảnh báo), bảo vệ công thức CSV/Excel injection, giới hạn tốc độ (rate limit) cụ thể, tách cột dữ liệu nhạy cảm nhân sự, quy định lưu trữ dữ liệu cá nhân/trẻ em theo pháp luật Việt Nam (chi tiết mục 6). |
| **Deployment & Observability** | Khá cơ bản | Chưa xác định vùng đặt máy chủ (data residency — ví dụ Singapore `ap-southeast-1` cho độ trễ VN & lưu ý pháp lý dữ liệu xuyên biên giới), RPO/RTO backup, chiến lược rollback migration, APM/error tracking (kèm lọc PII), CI/CD cho Mobile (EAS Build/Submit) và Web (Vercel), và quy trình đồng bộ phiên bản API↔Mobile cũ chưa cập nhật. |

### 2.3 Đánh giá khả năng mở rộng (Scalability)

- **Từ 20–50 lên 200–500 nhân sự / 5–20 cơ sở:** Kiến trúc Modular Monolith + PostgreSQL hoàn toàn đáp ứng thoải mái nếu:
  - Chuẩn hóa index ngay từ đầu (`organization_id`, `branch_id`, `employee_id`, `starts_at`, `status`, composite indexes theo truy vấn phổ biến).
  - Tối ưu RLS policies bằng hàm `SECURITY DEFINER` có cache theo transaction (`STABLE`, `search_path = ''`) và hạn chế JOIN nhiều tầng trong mỗi dòng.
  - Đưa tác vụ nặng (tính lương hàng loạt, tạo báo cáo PDF/XLSX, gửi thông báo hàng loạt, tạo lịch lặp) sang job/queue bất đồng bộ thay vì chặn HTTP request.
- **Khả năng mở rộng đa tổ chức (SaaS Multi-tenant):** Schema hiện tại đã có `organization_id` trên nhiều bảng, nhưng `roles`, `permissions`, `profiles`, `cms_*` và subdomain/domain mapping chưa chốt là **Single-Organization Multi-Branch** hay **Multi-Tenant SaaS**. Cần xác nhận sớm vì ảnh hưởng lớn đến Auth, Routing và RLS.
- **Điểm nghẽn tiềm ẩn cần tránh:** `postgres_changes` trên Supabase Realtime kiểm tra RLS cho *từng subscriber* theo từng thay đổi; khi số kết nối tăng mạnh, nên cân nhắc dùng `Broadcast` từ server/trigger trên kênh private thay vì subscribe rộng trực tiếp vào bảng nghiệp vụ nhạy cảm.

---

## 3. Missing Requirements & Document Contradictions

### 3.1 Mâu thuẫn trực tiếp giữa các tài liệu hiện có

| # | Mâu thuẫn | Tài liệu A | Tài liệu B | Tác động |
|---|---|---|---|---|
| C1 | **Phạm vi Mobile App (NGHIÊM TRỌNG)** | Yêu cầu bắt buộc của dự án: **100% Feature Parity** giữa Web và Mobile cho cả 6 vai trò | `PROJECT_OVERVIEW.md` §2, `ARCHITECTURE.md` §2, `UI_UX_GUIDELINES.md` §3–4, `SRS.md` NFR-UX-01, `WORKFLOWS.md` §4, `AGENTS.md` §5 chỉ mô tả Mobile cho tác vụ giáo viên/cá nhân (5 tabs), Admin Web có 16 mục | Lệch kiến trúc, UX, estimate, API và test plan nếu không sửa đồng bộ |
| C2 | **Phân hệ Assets (Tài sản/Thiết bị Robotics)** | `UI_UX_GUIDELINES.md` §3 có mục menu **`Assets`** trên Admin Web | Không xuất hiện ở `SRS.md`, `DATABASE_SCHEMA.md`, `ROLE_PERMISSION_MATRIX.md`, `WORKFLOWS.md`, `API_CONTRACT.md`, `ARCHITECTURE.md` | Không biết có làm trong Release 1 hay hoãn sang P1/P2 |
| C3 | **Cơ sở tính lương theo tháng (Monthly)** | `OPEN_DECISIONS.md` D.2 liệt kê: *"hourly, per session, **monthly**, or mixed"* | `SRS.md` FR-PAY-002 & `ATTENDANCE_PAYROLL_RULES.md` §6 chỉ đề cập *hourly, per-session, fixed allowance, overtime, deductions* (không có lương cứng theo tháng/prorate ngày công) | Có thể thiết kế sai bảng `pay_rate_rules` và payroll engine |
| C4 | **Quy trình duyệt lịch rảnh (Availability)** | `SRS.md` FR-SCH-002 có trạng thái `Approved`, `Rejected`; `ROLE_PERMISSION_MATRIX.md` có `availability.review` | `WORKFLOWS.md` §2 chỉ nói *"Manager reviews availability"* (không nêu bước approve/reject); `OPEN_DECISIONS.md` B.2 chưa chốt | Mơ hồ state machine và UX thông báo cho nhân viên |
| C5 | **Quản lý nghỉ phép (Leave Request)** | `ROLE_PERMISSION_MATRIX.md` §2 ghi Teacher có quyền *"request swaps/**leave**"* | Không có FR, bảng DB, permission, workflow, API endpoint nào cho Leave | Không thể kiểm tra xung đột xếp lịch và tính công khi nhân sự xin nghỉ |
| C6 | **Chiến lược API vs Supabase Direct** | `API_CONTRACT.md` thiết kế REST API với error envelope chuẩn, pagination, idempotency key | `ARCHITECTURE.md` nhấn mạnh Supabase PostgREST/RLS + `supabase/functions` mà không nêu ranh giới rõ | Nguy cơ frontend gọi thẳng DB, mobile gọi Edge Functions, web gọi Server Actions → phân mảnh logic |
| C7 | **File Master Spec trùng lặp & không được liên kết** | Có cả `MASTER_SPECIFICATION.md` và `STEM_ROBOTICS_MASTER_SPECIFICATION.md` (giống hệt từng byte) | `README.md` chỉ hướng dẫn đọc `docs/` và không nhắc đến 2 file gốc này | Rủi ro lệch phiên bản (documentation drift) khi các agent cập nhật tài liệu |
| C8 | **Public Website: Team Profile** | `UI_UX_GUIDELINES.md` §2 có trang *Teaching Team* công khai | Không có bảng CMS/consent riêng; không được phép lộ bảng `employees` ra công khai | Rủi ro lộ PII nhân viên nếu dev query nhầm bảng |
| C9 | **Điểm danh trên Web** | `WORKFLOWS.md` §4 & `ARCHITECTURE.md` §7 chỉ mô tả luồng check-in/out từ **Mobile app** | Yêu cầu **100% Feature Parity** buộc Web cũng phải có check-in/out (Browser Geolocation API + xử lý sai số cao) | Cần thiết kế thống nhất trải nghiệm sai số GPS khác biệt giữa mobile và desktop |

### 3.2 Các yêu cầu chức năng & vận hành còn thiếu

| Nhóm | Yêu cầu bị thiếu | Mức độ ưu tiên đề xuất | Lý do quan trọng với STEM Robotics |
|---|---|---|---|
| **Học vụ & Học viên** | Điểm danh học viên theo buổi (`student_attendance`) | **Cần xác nhận (đề xuất P0/P1)** | Hiện chỉ có điểm danh *nhân viên*, chưa có điểm danh *học viên* dù đã có `class_enrollments` |
| **Học vụ & Học viên** | Thông tin Phụ huynh/Người giám hộ & đồng ý sử dụng hình ảnh học viên | **P0 (nếu lưu học viên)** | Học viên STEM Robotics chủ yếu là trẻ em; cần liên hệ khẩn cấp và consent khi đăng ảnh dự án lên web |
| **Học vụ & Học viên** | Tạo lịch lặp lại (Recurrence templates) cho cả lớp học và lịch rảnh | **P0** | FR-SCH-001 đã nhắc lịch rảnh lặp lại nhưng chưa có mô hình; tạo tay từng buổi cho khóa 12–24 buổi rất dễ sai |
| **Học vụ & Học viên** | Định biên nhân sự tối thiểu theo khóa/lớp (VD: 1 GV + 1 TG / 12 HV) | **P0** | FR-SCH-005 yêu cầu cảnh báo thiếu nhân sự khi publish lịch, nhưng chưa có nơi cấu hình |
| **Nhân sự & Vận hành** | Quản lý Nghỉ phép (`leave_requests`) & Nghỉ lễ/đóng cửa cơ sở tác động lịch dạy | **Cần xác nhận (P0/P1)** | Liên kết trực tiếp với xếp lịch, dạy thay và tính lương |
| **Tài sản/Thiết bị (Robotics)** | Quản lý kho bộ kit LEGO/VEX/Arduino, laptop, cảm biến, cấp phát theo lớp/cơ sở, báo hỏng/bảo trì | **Cần xác nhận** | Đã xuất hiện trên menu Admin Web (`Assets`) nhưng chưa có đặc tả |
| **Điểm danh & Lương** | Chính sách **giải trình / khiếu nại công (timesheet dispute)** phía nhân viên | **P0/P1** | `WORKFLOWS.md` §7 nhắc tới nhưng chưa có FR, API, bảng lưu lịch sử tranh chấp |
| **Điểm danh & Lương** | Quy trình **phát hành payslip có kiểm soát** (`released_at`) & xác nhận đã xem | **P0/P1** | Khóa bảng lương chưa nên tự động lộ ngay cho nhân viên khi HR còn kiểm tra đối soát cuối |
| **Điểm danh & Lương** | **Hạch toán chi phí lương theo cơ sở** khi nhân sự dạy chéo nhiều cơ sở | **P0** | Quản lý cơ sở và chủ trung tâm cần báo cáo chi phí nhân sự đúng cơ sở phát sinh |
| **Điểm danh & Lương** | **Màn hình cấu hình quy tắc điểm danh & chính sách công/lương** (attendance window, late threshold, require teaching report trước khi tính công) | **P0** | Hiện chưa có nơi quản trị cấu hình động thay vì hardcode |
| **CMS & Leads** | Lịch sử chăm sóc khách hàng tiềm năng (`lead_activities`: gọi, Zalo, ghi chú, hẹn học thử, chuyển đổi) | **P0** | `WORKFLOWS.md` §9 nêu rõ nhưng schema `leads` chưa có bảng log |
| **CMS & Leads** | Thư viện media CMS, tách quyền tạo nháp (`cms.edit`) và xuất bản (`cms.publish`), bản xem trước an toàn | **P1** | Đảm bảo không đăng nhầm nội dung/ảnh học viên chưa được duyệt |
| **Đồng bộ & Mobile** | Quản lý thiết bị/phiên đăng nhập, thu hồi phiên khi mất máy, Deep Linking đồng nhất Web↔Mobile | **P0** | Quan trọng cho bảo mật BYOD và trải nghiệm thông báo mở đúng màn hình |
| **Đồng bộ & Mobile** | Chính sách **bắt buộc cập nhật phiên bản Mobile App** (Force/Soft Update check khi API thay đổi breaking) | **P0** | Mobile không tự cập nhật tức thời như Web; tránh lỗi tính công/điểm danh trên app cũ |
| **Quản trị & Dữ liệu** | Ma trận quyền mặc định (`Role × Permission × Scope`), Nhật ký xuất dữ liệu nhạy cảm (`data_export_logs`), Quản trị thông báo/email template | **P0** | Đảm bảo kiểm toán và vận hành nhất quán |
| **Vận hành Production** | Monitoring/alerting, quy trình backup/restore cụ thể (RPO/RTO), quy trình hỗ trợ sự cố khi GV không điểm danh được sát giờ dạy | **P0** | Giảm rủi ro gián đoạn ca dạy thực tế |

---

## 4. Architecture Risks

| Mã rủi ro | Mô tả rủi ro | Mức độ | Khả năng | Tác động | Hướng giảm thiểu |
|---|---|---|---|---|---|
| **R-01** | **Phá vỡ Feature Parity giữa Web và Mobile** do thiết kế hiện tại coi Mobile là app phụ cho giáo viên | **Critical** | Cao | Trễ tiến độ, phải viết lại navigation/API/state trên Mobile | Áp dụng Parity-by-Default ngay từ Phase 0: thiết kế chung API/contract, làm Web + Mobile song song theo từng vertical slice, đưa Parity Check vào Release Gate |
| **R-02** | **Phân mảnh Backend/API Logic** (trộn Next.js Server Actions, Edge Functions, PostgREST trực tiếp và client logic) | **Critical** | Cao | Hai nền tảng xử lý nghiệp vụ khác nhau, lệch validate, lỗ hổng bảo mật | Chốt 1 Single Backend API Layer duy nhất (xem so sánh ở mục 9.1), cấm đặt mutation nghiệp vụ nhạy cảm riêng trong Next.js |
| **R-03** | **Sai lệch tính lương / trả trùng công / sửa dữ liệu sau khóa** | **Critical** | Trung bình | Thiệt hại tài chính, mất niềm tin nhân sự, rủi ro pháp lý | Dùng integer `bigint` VND + integer phút (hoặc `numeric` cố định), unique source constraint, DB trigger chặn sửa bảng lương đã khóa, golden test fixtures đối chiếu độc lập |
| **R-04** | **Rò rỉ dữ liệu liên cơ sở hoặc lộ lương/PII qua RLS sai hoặc thiếu** | **Critical** | Trung bình | Sự cố bảo mật/riêng tư nghiêm trọng (đặc biệt dữ liệu trẻ em và lương) | Default-deny RLS mọi bảng, tách bảng cột nhạy cảm, automated RLS integration test cho cả 6 vai trò và multi-branch trên DB thật |
| **R-05** | **Xung đột đồng thời khi 2 quản lý sửa lịch / duyệt công / chạy lương cùng lúc (Web & Mobile)** | **High** | Trung bình | Ghi đè dữ liệu âm thầm, xếp trùng lịch giáo viên | Optimistic locking (`version` column), advisory locks / transactional conflict check, idempotency keys |
| **R-06** | **Điểm danh GPS kém ổn định ở trường liên kết / trong nhà / trên trình duyệt Web** | **High** | Cao | Tỷ lệ ngoại lệ tăng vọt, quá tải hàng chờ duyệt thủ công cho quản lý | Thiết lập rõ ngưỡng `max_accepted_accuracy_m` theo từng địa điểm, luồng ngoại lệ 1-chạm rõ ràng, tùy chọn QR code tại điểm dạy (`FR-ATT-010`) |
| **R-07** | **Phức tạp hóa UX Mobile khi đưa đủ 16+ phân hệ quản trị lên màn hình nhỏ** | **High** | Cao | Màn hình quá tải, khó dùng với tác vụ bảng biểu/lịch/CMS | Không bê nguyên layout desktop lên mobile; dùng progressive disclosure, card list, filter drawer, bottom sheet, view Agenda/Day-lane cho lịch, và phân cấp menu theo role |
| **R-08** | **Chậm phản hồi từ các quyết định nghiệp vụ mở (`OPEN_DECISIONS.md`)** | **High** | Cao | Phải sửa migration và logic tính lương nhiều lần | Chốt danh sách Blocker (mục 10) trước khi freeze schema và bắt đầu code Phase 1 |
| **R-09** | **Giữ nguyên JWT còn hạn sau khi khóa tài khoản nhân sự hoặc mất thiết bị** | **High** | Trung bình | Nhân sự cũ vẫn truy cập/nhận realtime trong thời gian JWT còn hiệu lực | Ràng buộc `is_active_user()` ngay trong RLS/API + gọi revoke refresh token/session phía Auth + đóng kênh Realtime |
| **R-10** | **Trễ/lỗi do chưa chốt chính sách pháp lý Việt Nam (bảo vệ dữ liệu cá nhân, dữ liệu trẻ em, lao động, thuế)** | **High** | Trung bình | Phải sửa kiến trúc lưu trữ, consent, vùng hosting hoặc công thức lương trước go-live | Mời chuyên gia pháp lý/kế toán VN rà soát trước khi freeze thiết kế dữ liệu & quy tắc lương |
| **R-11** | **Phụ thuộc vùng mạng/điện thoại yếu & chưa có Force Update cho Mobile** | **Medium** | Cao | App cũ gửi payload lỗi sau khi nâng cấp API | Version API (`/v1/...`), chính sách tương thích ngược + endpoint kiểm tra `min_supported_app_version` |
| **R-12** | **Trùng lặp tài liệu gốc & Drift thông số kỹ thuật** | **Medium** | Cao | Developer/Agent đọc sai bản tài liệu cũ | Chỉ giữ 1 nguồn sự thật duy nhất tại `docs/`, sinh tài liệu API (OpenAPI) từ schema/validation thực tế |

---

## 5. Database Review

Đánh giá chi tiết `docs/DATABASE_SCHEMA.md` (~37 bảng hiện có) về tính đầy đủ, chuẩn hóa, toàn vẹn dữ liệu, hiệu năng và khả năng đáp ứng nghiệp vụ **lịch dạy, điểm danh, bảng công, tính lương**.

### 5.1 Đánh giá các lỗi/lỗ hổng kỹ thuật trong schema hiện tại

| # | Vấn đề | Bảng bị ảnh hưởng | Phân tích & Đề xuất |
|---|---|---|---|
| D1 | **Thiếu `organization_id` ở nhiều bảng con** | `user_role_assignments`, `employee_skills`, `employee_documents`, `course_versions`, `class_enrollments`, `session_staff`, `teaching_reports`, `schedule_change_requests`, `schedule_revisions`, `training_participants`, `attendance_events`, `attendance_adjustment_requests`, `pay_rate_rules`, `timesheet_entries`, `timesheet_adjustments`, `payroll_items`, `payroll_item_lines`, `payroll_adjustments`, `notifications` | Trái quy ước §1 của chính tài liệu. Khi viết RLS bắt buộc phải JOIN ngược nhiều cấp → chậm và dễ sai. Đề xuất bổ sung `organization_id` kèm composite FK `(organization_id, parent_id)` để không bao giờ lệch tenant. |
| D2 | **Thiếu `branch_id` cho hạch toán & phân quyền đa cơ sở** | `attendance_records`, `timesheet_entries`, `payroll_item_lines`, `leads`, `teaching_reports` | Khi 1 giáo viên dạy ở nhiều cơ sở, quản lý cơ sở chỉ được xem công/báo cáo/buổi dạy phát sinh ở cơ sở mình. Bắt buộc lưu `branch_id` tại nơi công việc thực sự diễn ra. |
| D3 | **Polymorphic FK không đảm bảo toàn vẹn tham chiếu** | `attendance_records(work_item_type, work_item_id)`, `timesheet_entries(source_type, source_id)`, `user_role_assignments(scope_type, scope_id)` | PostgreSQL không thể đặt Foreign Key cho cột polymorphic → nguy cơ bản ghi mồ côi (orphan rows). Đề xuất ưu tiên **cột FK nullable tường minh** kèm `CHECK (num_nonnulls(...) = 1)` (ví dụ `session_id`, `training_participant_id`). |
| D4 | **Không thể đặt `EXCLUDE USING gist` trực tiếp cho chống trùng lịch** | `session_staff` ↔ `teaching_sessions` | `starts_at`/`ends_at` nằm ở `teaching_sessions`, còn `employee_id` nằm ở `session_staff`. PostgreSQL không hỗ trợ exclusion constraint xuyên 2 bảng. Cần: (a) denormalize `starts_at`, `ends_at`, `status` xuống `session_staff` (hoặc tạo bảng `employee_busy_slots` hợp nhất cả lịch dạy, đào tạo, nghỉ phép được duyệt) đồng bộ bằng trigger, HOẶC (b) dùng transactional advisory lock + trigger kiểm tra chéo cả `teaching_sessions`, `training_events`, `training_participants` và `leave_requests`. |
| D5 | **Thiếu snapshot geofence tại thời điểm điểm danh** | `attendance_records`, `attendance_events` | Nếu sau này quản lý đổi tọa độ/bán kính geofence của cơ sở, lịch sử điểm danh cũ không còn chứng minh được *vì sao* bản ghi từng đạt `Within Geofence` hay `Outside Geofence`. Cần lưu snapshot: `location_lat_snapshot`, `location_lng_snapshot`, `geofence_radius_snapshot_m`, `max_accuracy_snapshot_m`, `computed_distance_m`, và cờ `policy_version`. |
| D6 | **Tách chưa rõ "lần thử điểm danh" và "bản ghi điểm danh chính thức"** | `attendance_records` vs `attendance_events` | Nếu giáo viên bấm check-in lần 1 ở ngoài bán kính rồi đi vào trong bấm lần 2, schema hiện chưa quy định rõ: tạo bản ghi mới, cập nhật bản ghi Pending Review, hay lưu nhiều attempt dưới 1 record? Cần làm rõ state machine và ràng buộc `UNIQUE` hợp lý (cho phép tối đa 1 record active/valid cho mỗi `(employee_id, work_item)` và lưu mọi lần thử trong `attendance_events`). |
| D7 | **Chưa an toàn về kiểu dữ liệu tiền tệ & đơn vị công** | `pay_rate_rules`, `timesheet_entries`, `timesheet_adjustments`, `payroll_items`, `payroll_item_lines`, `payroll_adjustments` | Tài liệu đề xuất `integer` VND nhưng chưa chốt dứt khoát giữa `integer` và `numeric(18,2)`. **Khuyến nghị `bigint`** (tránh tràn 32-bit `~2.14 tỷ VND` ở tổng quỹ lương tổ chức/năm). Đơn vị giờ công không nên dùng float; nên lưu `duration_minutes` (integer) hoặc `numeric(10,4)` kèm quy tắc làm tròn tường minh. |
| D8 | **Khó chặn trả lương trùng & chạy trùng payroll** | `timesheet_entries`, `payroll_runs`, `payroll_items` | `payroll_runs.scope_json` là JSON tự do nên không thể đặt UNIQUE constraint chống chồng lấn kỳ lương/cơ sở. Cần `scope_type` (`organization` \| `branch`) + `scope_branch_id` (nullable), và cơ chế khóa đánh dấu `timesheet_entry_id` đã thuộc một `payroll_run` active/locked (trừ `adjustment_run`). |
| D9 | **Thiếu tách bạch cột dữ liệu nhạy cảm nhân sự** | `employees` | PostgreSQL RLS hoạt động theo *dòng (row)*, không phải theo *cột (column)*. Nếu gom thông tin nhạy cảm (CCCD, số tài khoản, liên hệ khẩn cấp, mã số thuế, thông tin lương) chung bảng với hồ sơ giảng dạy (tên, kỹ năng, email công việc) thì dễ bị lộ qua query. Cần tách bảng `employee_private_profiles` / `employee_bank_accounts`. |
| D10 | **Chưa hỗ trợ trường liên kết dùng chung giữa nhiều cơ sở** | `locations` | `ARCHITECTURE.md` §5 nhắc trường liên kết có thể được dùng chung giữa nhiều cơ sở, nhưng bảng `locations` chỉ có 1 cột `branch_id` duy nhất. Cần xác nhận và (nếu dùng chung) bổ sung bảng nối `branch_locations`. |
| D11 | **Thiếu trường `updated_at`, `created_by`, `updated_by`, `version`, `archived_at` không đồng đều** | Nhiều bảng nghiệp vụ cốt lõi | Gây khó khăn cho optimistic concurrency control (đồng bộ Web↔Mobile), audit nhẹ và soft archive. |
| D12 | **Trùng lặp thông tin & thiếu `nullable` rõ ràng cho onboarding** | `profiles.phone` vs `employees.phone`; `employees.user_id` | Trong luồng onboarding (`WORKFLOWS.md` §1), tạo hồ sơ nhân viên trước rồi mới mời kích hoạt tài khoản → `employees.user_id` phải **nullable** (`UNIQUE(organization_id, user_id) WHERE user_id IS NOT NULL`). Cần định rõ nguồn sự thật duy nhất cho số điện thoại/tên hiển thị. |
| D13 | **Thiếu `UNIQUE` và `CHECK` constraints cụ thể** | Nhiều bảng | Cần liệt kê tường minh: `UNIQUE(organization_id, employee_code)`, `UNIQUE(organization_id, code)` trên `branches`/`courses`/`skills`, `CHECK (ends_at > starts_at)` trên mọi bảng thời gian, `CHECK (latitude BETWEEN -90 AND 90)`, `CHECK (longitude BETWEEN -180 AND 180)`, `CHECK (geofence_radius_m > 0)`, `UNIQUE(session_id, employee_id)` trên `session_staff`, `UNIQUE(training_event_id, employee_id)` trên `training_participants`. |
| D14 | **Chưa rõ cơ chế bất biến (immutability) ở tầng DB** | `attendance_events`, `audit_logs`, `schedule_revisions`, `payroll_runs` (locked), `payroll_items`, `payroll_item_lines` | Chỉ dựa vào quy tắc ứng dụng là không đủ. Cần REVOKE `UPDATE/DELETE` cho application roles và đặt DB trigger chặn sửa/xóa bản ghi bất biến/đã khóa. |
| D15 | **Kiểu dữ liệu tọa độ** | `locations`, `attendance_records`, `attendance_events` | Chưa chỉ rõ dùng PostGIS (`geography(Point, 4326)`) hay `double precision`/`numeric(9,6)`. Khuyến nghị bật PostGIS để tính khoảng cách trắc địa chính xác bằng `ST_Distance` và hỗ trợ spatial index nếu mở rộng địa điểm. |

### 5.2 Các bảng còn thiếu cần cân nhắc bổ sung (trước khi freeze schema)

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ BRANCHES : has
    BRANCHES ||--o{ LOCATIONS : manages
    ORGANIZATIONS ||--o{ ATTENDANCE_POLICIES : configures
    ORGANIZATIONS ||--o{ WORK_TYPES : defines
    EMPLOYEES ||--o{ EMPLOYEE_PRIVATE_PROFILES : protects
    EMPLOYEES ||--o{ LEAVE_REQUESTS : submits
    EMPLOYEES ||--o{ AVAILABILITY_RECURRENCE_RULES : defines
    COURSES ||--o{ COURSE_STAFFING_REQUIREMENTS : requires
    CLASSES ||--o{ SESSION_RECURRENCE_RULES : generates
    STUDENTS ||--o{ STUDENT_GUARDIANS : links
    STUDENT_GUARDIANS ||--o{ GUARDIAN_CONSENTS : grants
    TEACHING_SESSIONS ||--o{ STUDENT_ATTENDANCE : records
    PAYROLL_RUNS ||--o{ PAYSLIPS : releases
    PAYROLL_RUNS ||--o{ DATA_EXPORT_LOGS : tracks
    LEADS ||--o{ LEAD_ACTIVITIES : tracks
    USERS ||--o{ DEVICE_TOKENS : registers
    SYSTEM ||--o{ IDEMPOTENCY_KEYS : deduplicates
```

**Danh sách nhóm bảng đề xuất bổ sung:**
1. **Hạ tầng kỹ thuật & bảo mật:** `idempotency_keys`, `device_tokens` (push + thu hồi thiết bị), `notification_preferences`, `data_export_logs`, `app_version_policies` (force/soft update cho Mobile).
2. **Tổ chức & Chính sách động:** `organization_holidays` / `branch_holidays`, `branch_operating_hours`, `branch_locations` (nếu trường liên kết dùng chung), `attendance_policies` (check-in open window, late/early thresholds, require teaching report), `work_types` (chuẩn hóa danh mục thay cho text tự do), `employee_private_profiles` (tách cột nhạy cảm).
3. **Lịch dạy & Nhân sự:** `availability_recurrence_rules`, `session_recurrence_rules` (sinh lịch theo chuỗi cho khóa học), `course_staffing_requirements` (số lượng GV/TG tối thiểu), `leave_requests`, `employee_busy_slots` (hoặc trigger đồng bộ chống trùng lịch giữa dạy học + đào tạo + nghỉ phép).
4. **Học viên & Phụ huynh:** `student_guardians`, `guardian_consents` (đồng ý xử lý dữ liệu trẻ em & hình ảnh), `student_attendance` (nếu xác nhận P0/P1), `student_assessments` / `student_progress` (FR-EDU-006), `session_materials` (FR-EDU-007).
5. **Điểm danh & Tính lương:** `attendance_qr_tokens` (nếu bật QR xoay vòng FR-ATT-010), `timesheet_disputes` (khiếu nại công), `payslips` (trạng thái `released_at`, xác nhận xem của nhân viên), `payroll_run_inputs` (junction table nối chính xác `payroll_run_id` ↔ `timesheet_entry_id` để đảm bảo **không bao giờ tính trùng** một dòng công vào 2 kỳ lương!).
6. **CMS & CRM:** `lead_activities`, `cms_media`, `cms_team_profiles` (tách khỏi `employees` để hiển thị công khai có consent).
7. **Assets (CHỈ tạo nếu xác nhận in-scope):** `asset_categories`, `assets`, `asset_assignments`, `asset_maintenance_logs`.

### 5.3 Đánh giá khả năng đáp ứng nghiệp vụ trọng tâm

- **Lịch dạy (Scheduling):** *Đáp ứng mức cơ bản.* Thiếu lịch lặp, thiếu cấu hình định biên nhân sự, thiếu cơ chế DB chống trùng lịch xuyên `session_staff` + `training` + `leave`.
- **Điểm danh GPS (Attendance):** *Khá tốt về ý tưởng, thiếu snapshot & phân tách attempts.* Cần bổ sung snapshot thông số geofence, `computed_distance_m`, cờ nguồn nền tảng (`web` / `ios` / `android`), và tách rõ `attendance_events` với `attendance_records`.
- **Bảng công (Timesheet):** *Thiếu quy tắc tự động hóa & tranh chấp.* Chưa mô tả rõ cột `branch_id`, nguồn `duration_minutes`, điều kiện ràng buộc `teaching_report` bắt buộc trước khi sinh công hay không, và `timesheet_disputes`.
- **Tính lương (Payroll):** *Khá chặt chẽ ở cấp độ snapshot nhưng thiếu an toàn chống trùng & cơ sở pháp lý mở.* Cần `payroll_run_inputs`, `bigint` VND, `scope_type`, `payslips` release gate, và xác nhận lương tháng (monthly) có trong phạm vi hay không.

---

## 6. Security Review

| Hạng mục | Thực trạng tài liệu | Lỗ hổng / Điểm cần bổ sung | Mức độ ưu tiên |
|---|---|---|---|
| **Authentication & Session** | Dùng Supabase Auth, lưu token an toàn trên Mobile | Chưa chỉ rõ Web dùng `HttpOnly; Secure; SameSite` cookies (PKCE) và Mobile dùng `expo-secure-store`. Chưa có cơ chế thu hồi phiên tức thì khi nhân sự nghỉ việc/bị khóa hoặc mất máy. **Nên nâng MFA từ P1 lên P0** tối thiểu cho `Super Admin`, `HR/Operations` và `Payroll Approver`. | **Critical** |
| **RBAC, RLS & Scope** | Có nguyên tắc default-deny, multi-role, branch scope | Chưa có bảng ma trận `Role × Permission × Scope` mặc định. Cần quy tắc giải quyết xung đột khi 1 user giữ nhiều role (union quyền nhưng scope phải kiểm tra theo cặp `(role, scope)` cụ thể, tránh *cross-scope privilege leak*!). Bắt buộc kiểm tra `search_path = ''` cho mọi hàm `SECURITY DEFINER`. | **Critical** |
| **Separation of Duties (SoD)** | Có nêu khuyến nghị trong tài liệu | Cần cưỡng chế ở **tầng DB/API** (không chỉ UI): cấm tự duyệt ngoại lệ điểm danh, tự duyệt điều chỉnh công, tự duyệt bảng lương do mình tạo — **và xác định quy trình fallback/break-glass** khi cơ sở nhỏ chỉ có 1 quản lý duy nhất (mọi ngoại lệ break-glass phải ghi audit đặc biệt + báo Super Admin). | **High** |
| **API & Anti-IDOR / Rate Limit** | Nêu nguyên tắc chung tốt | Cần cấu hình rate-limit cụ thể cho `/public/leads` (kèm CAPTCHA/Cloudflare Turnstile), `/auth/*`, `/attendance/check-in`, và export endpoints. Đảm bảo server **luôn suy diễn** `actor_user_id`, `employee_id`, `organization_id`, `server_timestamp` từ session & server clock. | **High** |
| **GPS Privacy & Anti-Spoofing** | Tốt: chỉ thu GPS khi bấm check-in/out, không track ngầm | Bổ sung đọc cờ `mocked` (Android) / tín hiệu bất thường (nhảy tọa độ phi thực tế giữa 2 sự kiện gần nhau) như **cờ cảnh báo `Pending Review`** chứ không khẳng định chắc chắn gian lận. Lưu ý Web desktop thường trả tọa độ Wi-Fi/IP sai số lớn (cần phản hồi UX rõ). Cần thông báo thu thập vị trí rõ ràng cho nhân viên. | **High** |
| **File Storage Security** | Mới ghi "approved documents and media" | Tách riêng public bucket (chỉ ảnh CMS đã duyệt) và private buckets (hồ sơ nhân sự, hợp đồng, ảnh học viên, báo cáo giảng dạy, file xuất bảng lương). Truy cập private chỉ qua signed URL thời hạn ngắn (VD 5–15 phút). Kiểm tra magic bytes/MIME, giới hạn dung lượng, **tự động strip EXIF metadata** (chứa GPS nhà riêng/trường học). | **High** |
| **Export Security (CSV/Excel Injection)** | Chưa đề cập | **Rủi ro thực tế:** Ghi chú nhân viên/khách hàng bắt đầu bằng `=`, `+`, `-`, `@`, `\t`, `\r` khi xuất CSV/Excel có thể thực thi công thức độc hại trên máy HR/Quản lý. Cần sanitize trước khi xuất. | **High** |
| **Realtime Security** | Chưa đề cập | Đảm bảo người dùng bị khóa tài khoản hoặc vừa bị gỡ khỏi một cơ sở không tiếp tục nhận dữ liệu nhạy cảm qua WebSocket mở sẵn. Tránh broadcast lương/dữ liệu cá nhân thô trong payload realtime — chỉ gửi ID/event để client fetch lại qua API đã kiểm tra quyền. | **High** |
| **Public Web & CMS Exposure** | Đã lưu ý draft không lộ public | Không cho role `anon` quyền `SELECT` bảng `leads` hay `employees`. Trang *Teaching Team* phải lấy từ bảng curated riêng có consent. Thêm CSP headers, XSS sanitization cho nội dung rich-text CMS. | **High** |
| **Audit Logs & Logging Hygiene** | Có thiết kế `audit_logs` | Bổ sung `request_id`, `client_platform` (`web`/`ios`/`android`/`system`), `user_agent`, và trigger chặn UPDATE/DELETE. Error monitoring (VD Sentry) phải bật **PII scrubbing** (không gửi GPS, số điện thoại, số tiền lương, token, cookie lên log bên thứ ba). | **Medium–High** |
| **Secrets & Supply Chain** | Có cấm đưa secret vào client bundle | Thêm CI secret scanning (gitleaks/trufflehog), quy trình xoay khóa, tách hoàn toàn project Supabase Local/Staging/Prod (không dùng dữ liệu thật ở Staging — ẩn danh hóa). | **High** |
| **Pháp lý & Bảo vệ dữ liệu (Việt Nam)** | `OPEN_DECISIONS.md` G.5 đã nêu cần cố vấn | Cần chuyên gia pháp lý rà soát nghĩa vụ bảo vệ dữ liệu cá nhân (đặc biệt dữ liệu **vị trí GPS**, **học viên trẻ em**, **hồ sơ lao động**, **chuyển dữ liệu xuyên biên giới** nếu hosting ngoài Việt Nam) và quy định lưu trữ hồ sơ lương/chấm công. | **High** |

---

## 7. Web–Mobile Feature Parity Matrix

> [!WARNING]
> **Phát hiện mâu thuẫn nghiêm trọng nhất của dự án:** Tài liệu hiện tại (`PROJECT_OVERVIEW.md`, `ARCHITECTURE.md`, `UI_UX_GUIDELINES.md`, `AGENTS.md`) đang thiết kế Mobile chỉ có 5 tab cá nhân, thiếu phần lớn trong 16 phân hệ của Admin Web.  
> Ma trận dưới đây chuẩn hóa toàn bộ chức năng cần có trên **CẢ WEB LẪN MOBILE** để đạt **100% Feature Parity** cho cả 6 vai trò (không bỏ sót bất kỳ chức năng quản trị, phê duyệt, báo cáo hay tính lương nào).

**Chú giải trạng thái tài liệu hiện tại:**
- `✅` Đã có mô tả tương đối rõ
- `🟡` Có nhắc sơ sài / thiếu chi tiết hoặc thiếu API/DB
- `❌` Thiếu trên nền tảng đó trong tài liệu hiện tại
- `⚠️` Cần xác nhận phạm vi với chủ dự án

| Phân hệ | Chức năng / Nghiệp vụ chi tiết | Vai trò liên quan | Ưu tiên | UX Web (Desktop-first) | UX Mobile (Touch-first, KHÔNG cắt giảm tính năng) | Hiện trạng Web | Hiện trạng Mobile | Ghi chú kỹ thuật Parity |
|---|---|---|:---:|---|---|:---:|:---:|---|
| **1. Xác thực & Tài khoản** | Đăng nhập, đăng xuất, quên/đặt lại mật khẩu | Cả 6 vai trò | P0 | Form SSR/SPA, HttpOnly Cookie | Form native + `expo-secure-store` + tùy chọn sinh trắc học mở khóa local | ✅ | 🟡 | Dùng chung Auth API; biometric chỉ mở khóa phiên local, không thay MFA server |
| | Bật/tắt & xác thực MFA | Privilege roles (khuyến nghị P0) / All (P1) | P0/P1 | QR + OTP input | OTP input + copy secret / Authenticator deep link | 🟡 | ❌ | Đồng bộ trạng thái MFA qua Supabase Auth |
| | Xem & thu hồi thiết bị / phiên đang đăng nhập | Cả 6 vai trò | P0 | Bảng phiên + nút Revoke | Danh sách card thiết bị + vuốt/bấm Revoke | ❌ | ❌ | Cần bảng tracking/API revoke session |
| **2. Tổng quan (Dashboard)** | KPI, cảnh báo, việc cần duyệt, lịch hôm nay theo đúng vai trò & cơ sở | Cả 6 vai trò | P0 | Multi-column grid + biểu đồ + bộ lọc cơ sở | Card dọc kéo xuống tải lại + horizontal KPI carousel + bộ lọc cơ sở bottom sheet | ✅ | 🟡 (chỉ có bản GV) | Dùng chung endpoint `/dashboard/summary` theo scope |
| **3. Tổ chức, Cơ sở & Địa điểm** | Quản lý hồ sơ tổ chức, múi giờ, tiền tệ, cài đặt chung | Super Admin | P0 | Form nhiều tab | Grouped settings list + edit screen | 🟡 | ❌ | Optimistic locking `version` |
| | CRUD & lưu trữ cơ sở (Branches) | Super Admin, (read: CM/AM/HR) | P0 | Data table + modal/drawer | Searchable list + FAB thêm mới + detail/edit stack | ✅ | ❌ | Chung validation schema |
| | CRUD địa điểm dạy, chọn tọa độ bản đồ, bán kính geofence, độ chính xác GPS | Super Admin, CM (theo scope) | P0 | Split table + bản đồ tương tác | Full-screen map pin picker + slider bán kính + nút *"Lấy vị trí hiện tại"* | ✅ | ❌ | Mobile thực tế **tiện hơn** Web khi đứng ngay tại cơ sở để lấy tọa độ chuẩn! |
| | Cấu hình ngày nghỉ lễ & giờ hoạt động theo cơ sở | Super Admin, CM, HR | P1 | Calendar + form | List/month picker + form sheet | 🟡 | ❌ | Dùng chung ảnh hưởng xếp lịch |
| **4. Nhân sự, Kỹ năng & Tài liệu** | Danh sách, tìm kiếm, lọc theo cơ sở/vai trò/trạng thái/kỹ năng | Super Admin, CM, AM, HR | P0 | Data table có sort/filter | Card list + filter bottom sheet + infinite scroll | ✅ | ❌ | Chung pagination API |
| | Tạo hồ sơ, mời kích hoạt, cập nhật, khóa/vô hiệu hóa nhân sự | Super Admin, HR (CM nếu cấp quyền) | P0 | Wizard/form + tab chi tiết | Multi-step mobile form + action sheet khóa tài khoản có xác nhận | ✅ | ❌ | Chặn xóa cứng; revoke session tức thời |
| | Gán/thu hồi cơ sở làm việc kèm ngày hiệu lực | Super Admin, HR | P0 | Timeline/table assignment | List + add/edit bottom sheet + date picker | ✅ | ❌ | Ràng buộc effective date overlap |
| | Quản lý danh mục kỹ năng, chứng chỉ, xác minh năng lực nhân sự | Super Admin, AM, HR | P0 | Matrix/table + verify action | Card list + badge trạng thái + Verify button | ✅ | ❌ | Dùng chung rule phân công lịch |
| | Tải lên/xem/tải xuống tài liệu nhân sự (hợp đồng, chứng chỉ) | Super Admin, HR, Own (theo quyền) | P1 | File dropzone + preview modal | Camera scan / Document picker + in-app preview + Share sheet | 🟡 | ❌ | Private bucket + signed URL ngắn hạn |
| **5. Vai trò & Phân quyền** | Xem ma trận quyền, gán/gỡ nhiều vai trò kèm scope & ngày hiệu lực | Super Admin | P0 | Permission matrix table | Accordion theo role/module + toggle/assign sheet | 🟡 | ❌ | Cấm tự nâng quyền; bắt buộc audit log |
| **6. Khóa học & Chương trình** | CRUD danh mục khóa học, phiên bản giáo trình, độ tuổi | Super Admin, AM (read: others) | P0 | Catalog grid/table + version tabs | Card list + version selector + edit form | ✅ | ❌ | Versioned course không sửa đè lịch sử |
| | Cấu hình định biên GV/TG bắt buộc cho khóa học | Super Admin, AM | P0 | Form trên trang course version | Section chỉnh sửa trong course detail | ❌ | ❌ | Phục vụ cảnh báo FR-SCH-005 |
| **7. Lớp học & Học viên** | CRUD lớp học gắn khóa, cơ sở, địa điểm, ngày bắt đầu/kết thúc | Super Admin, AM, CM | P0 | Table + tabs chi tiết lớp | Card list + tab ngang trong detail lớp | ✅ | ❌ | Kiểm tra location thuộc branch hợp lệ |
| | Quản lý danh sách học viên, phụ huynh, đồng ý hình ảnh, ghi danh lớp | Super Admin, AM, CM, (read: GV/TG lớp mình) | P0 | Roster table + drawer phụ huynh | Searchable roster + Quick call/SMS parent + consent badges | 🟡 | ❌ | Thiếu bảng phụ huynh & consent trong schema cũ |
| | Điểm danh học viên theo buổi học | GV, TG, AM, CM | ⚠️ P0/P1 | Checklist nhanh trên session detail | Checklist chạm 1 tay (Có mặt / Vắng / Muộn) | ❌ | ❌ | Cần xác nhận đưa vào Release 1 |
| | Ghi nhận tiến độ/đánh giá học viên & đính kèm giáo án/ảnh sản phẩm Robotics | GV, TG, AM | P1 | Form đánh giá + upload nhiều ảnh | Mobile camera chụp trực tiếp dự án Robotics + form nhanh | 🟡 | ❌ | Tách quyền xem theo lớp được phân công |
| **8. Lịch rảnh & Xếp lịch dạy** | Gửi/sửa/rút lịch rảnh (theo ngày cụ thể hoặc lặp lại) | GV, TG (và nhân sự dạy) | P0 | Week slot grid kéo chọn | Touch-friendly week/day grid + recurring wizard | ✅ | 🟡 | Nhấn mạnh rõ: *Lịch rảnh ≠ Ca được phân công* |
| | Xem & duyệt/từ chối lịch rảnh (nếu chính sách yêu cầu duyệt) | CM, AM, Super Admin | P0 | Bảng tổng hợp theo GV/tuần | Filter theo ngày/GV + approve/reject swipe hoặc nút | 🟡 | ❌ | Chốt chính sách `OPEN_DECISIONS` B.2 |
| | Tạo/sửa/hủy buổi dạy đơn lẻ & tạo chuỗi buổi dạy lặp lại | AM, CM, Super Admin | P0 | Calendar create/edit modal | Bottom sheet / full-screen form + wizard tạo chuỗi | ✅ | ❌ | Server check overlap trước khi lưu |
| | Phân công GV/TG, cảnh báo xung đột trùng lịch/thiếu định biên/thiếu kỹ năng | AM, CM, Super Admin | P0 | Side-by-side timeline + warning banner | Staff picker thông minh hiện sẵn badge *"Rảnh / Trùng lịch / Đạt kỹ năng"* | ✅ | ❌ | Cùng validation engine server-side |
| | Xuất bản (Publish) lịch & theo dõi lịch sử thay đổi (revisions) | AM, CM, Super Admin | P0 | Bulk publish + diff view | Select & Publish bar + vertical diff cards | ✅ | ❌ | Tạo revision + gửi notification |
| | Xem lịch dạy (ngày/tuần/tháng theo NV, lớp, cơ sở) | Cả 6 vai trò (theo scope) | P0/P1 | Full week/month calendar grid | **Agenda / Day-lane / Mini-month calendar** + filter cơ sở/lớp/NV | ✅ | 🟡 (chỉ lịch cá nhân) | Giữ đủ filter giống Web, chỉ đổi layout |
| | Xác nhận đã nhận lịch (Acknowledge) | GV, TG | P0 | Banner + nút Xác nhận | Card Home + nút Xác nhận 1 chạm | ✅ | ✅ | Ghi nhận `acknowledged_at` |
| | Yêu cầu đổi ca / dạy thay / xin nghỉ phép & duyệt yêu cầu | GV/TG gửi; AM/CM duyệt | P0 | Queue table + conflict preview | Request card + conflict check summary + Approve/Reject | ✅ | 🟡 (gửi; thiếu màn duyệt) | Atomically cập nhật `session_staff` khi duyệt |
| | Xuất lịch dạy CSV / ICS | AM, CM, HR, GV/TG (own) | P1 | Download file trực tiếp | Tạo file server-side + mở OS Share Sheet / Save | 🟡 | ❌ | Dùng chung export API |
| **9. Đào tạo nội bộ** | CRUD sự kiện đào tạo (giảng viên, địa điểm, sức chứa, thời gian) | Super Admin, AM, HR, CM | P0 | Table/calendar + form | List + create/edit screen | ✅ | ❌ | Kiểm tra xung đột lịch người tham gia |
| | Đăng ký / chỉ định nhân sự tham gia | HR, AM, CM, Nhân viên | P0 | Bulk assign modal | Multi-select employee picker + nút Đăng ký | ✅ | 🟡 | Dùng chung ràng buộc capacity |
| | Điểm danh & xác nhận hoàn thành đào tạo + cập nhật kỹ năng | Facilitator, HR, AM | P0/P1 | Attendance matrix | Checklist chạm nhanh + GPS check-in (nếu áp dụng) | ✅ | 🟡 | Có thể nối trực tiếp sang `employee_skills` |
| | Đính kèm tài liệu & bài đánh giá đào tạo | AM, HR, Facilitator, Học viên | P1 | Upload + link viewer | Document picker + in-app PDF/media viewer | 🟡 | ❌ | Private storage + signed URL |
| **10. Báo cáo giảng dạy** | Nộp báo cáo sau buổi dạy (hoàn thành, chủ đề, vấn đề, ảnh) | GV, TG | P0 | Form trên session detail | Form nhanh + chụp ảnh trực tiếp từ camera | ✅ | ✅ | Kiểm tra ràng buộc trước khi tính công |
| | Xem & rà soát báo cáo giảng dạy thiếu/có vấn đề | AM, CM, Super Admin | P0 | Filter table + preview ảnh | Review queue cards + viewer ảnh phóng to | ✅ | ❌ | Cần bổ sung permission `teaching_report.review` |
| **11. Điểm danh GPS & Ngoại lệ** | Check-in / Check-out bằng GPS (+ tùy chọn quét QR tại điểm dạy) | GV, TG, và nhân sự thuộc diện chấm công | P0 | Browser Geolocation API + hiển thị sai số rõ + QR upload/cam | Native GPS + phản hồi khoảng cách/sai số + Camera quét QR | ❌ (doc chưa nêu cho Web) | ✅ | Chung server-side geofence; Web cần cảnh báo sai số Wi-Fi/IP cao |
| | Xem lịch sử điểm danh cá nhân & gửi yêu cầu giải trình/điều chỉnh | Cả 6 vai trò (own) | P0 | Table + drawer gửi giải trình | Timeline cards + form giải trình đính kèm bằng chứng | ✅ | ✅ | Không cho sửa/xóa evidence gốc |
| | Hàng chờ duyệt ngoại lệ điểm danh (lọc cơ sở, NV, ngày, trạng thái) | CM, HR, Super Admin (theo quyền) | P0 | Table + mini map so sánh tọa độ | Review cards + bản đồ thu nhỏ (tọa độ chấm vs tâm geofence) + nút Duyệt/Từ chối | ✅ | ❌ | Server chặn tự duyệt ngoại lệ của chính mình |
| | Điều chỉnh bản ghi điểm danh (append adjustment kèm lý do) | HR, CM, Super Admin (theo quyền) | P0 | Modal có audit diff | Form sheet bắt buộc nhập lý do + audit log viewer | ✅ | ❌ | Evidence gốc giữ nguyên bất biến |
| **12. Bảng công (Timesheets)** | Tạo bảng công nháp theo kỳ từ dữ liệu đã duyệt | HR, Super Admin | P0 | Wizard chọn kỳ/cơ sở | Action screen chọn kỳ/cơ sở + progress status | ✅ | ❌ | Chạy server-side idempotent |
| | Xem bảng công cá nhân & gửi khiếu nại sai lệch (nếu bật) | Cả 6 vai trò (own) | P0 | Table chi tiết từng buổi/giờ | Summary card + danh sách từng dòng công + nút *"Báo sai lệch"* | ✅ | ❌ | Phục vụ minh bạch trước khi chốt lương |
| | Xem bảng công cơ sở/tổ chức, rà soát thiếu check-out/bất thường | HR, CM, Super Admin | P0 | Filterable grid + highlight lỗi | Summary cards + filter lỗi + drill-down từng NV | ✅ | ❌ | Tuân thủ đúng branch scope |
| | Điều chỉnh công (kèm lý do), gửi duyệt (submit), duyệt/trả lại | HR (prepare/submit), Approver (approve) | P0 | Action bar + audit panel | Bottom sheet điều chỉnh + Approve/Return bar có xác nhận | ✅ | ❌ | Cấm tự duyệt điều chỉnh của chính mình |
| **13. Tính lương & Phiếu lương** | Cấu hình hồ sơ lương, đơn giá theo hiệu lực, phụ cấp/khấu trừ | HR (nếu cấp quyền), Super Admin | P0 | Tab cấu hình + history timeline | Detail stack + add effective-dated rate + lịch sử thay đổi | ✅ | ❌ | **Tối mật:** ẩn hoàn toàn khỏi vai trò không có `employee.salary.*` |
| | Tạo kỳ tính lương (Payroll Run), chạy tính / tính lại (recalculate) | HR / Payroll Preparer | P0 | Wizard + breakdown table | Step wizard + summary card + xem chi tiết từng NV | ✅ | ❌ | Chạy server-side; lưu snapshot & rule version |
| | Xem chi tiết tính lương (line items, nguồn timesheet, cảnh báo) | Authorized HR / Approver / Super Admin | P0 | Expandable table | Accordion theo nhóm (Lương cơ bản / Theo buổi / Phụ cấp / OT / Khấu trừ) | ✅ | ❌ | Minh bạch công thức đến từng `timesheet_entry` |
| | Duyệt bảng lương (Approve), Khóa bảng lương (Lock), Tạo đợt điều chỉnh sau khóa (Adjustment Run) | Authorized Approver / Super Admin | P0 | Double confirmation dialog + nhập lý do | Hold/Confirm modal rõ hậu quả + yêu cầu nhập lý do / xác thực lại (step-up auth) | ✅ | ❌ | **Khóa xong bất biến ở DB**; đề xuất yêu cầu step-up auth (OTP/password) |
| | Xuất bảng lương (PDF/XLSX/CSV) & Phát hành phiếu lương (Release Payslip) | Authorized HR / Approver | P0 | Download trực tiếp + nút Release | Server sinh file → Signed URL mở/lưu qua OS Share Sheet + nút Release | ✅ | ❌ | Ghi `data_export_logs` + sanitize CSV injection |
| | Xem phiếu lương cá nhân đã được phát hành | Cả 6 vai trò (own) | P1 (đề xuất P0) | Printable payslip view | Clean mobile payslip card + tải/chia sẻ PDF | 🟡 | ❌ | Dùng permission riêng `payroll.read_own` |
| **14. Public Website (Khách vãng lai)** | Trang chủ, Giới thiệu, Khóa học, Dự án Robotics, Thành tích, Tin tức/Sự kiện, Đội ngũ GV, Liên hệ/Đăng ký học thử | Công chúng (Guest) | P0 | Website Next.js SSR/SEO chuẩn | **Cần xác nhận:** Xem bản preview CMS trong Mobile App (nếu là công cụ nội bộ) hay có app công khai riêng? | ✅ | ⚠️ | Phần nội bộ **CMS & Leads** bắt buộc parity 100% trên cả Web & Mobile |
| **15. CMS & Media** | CRUD trang/bài viết/khóa học công khai/dự án/sự kiện/đội ngũ GV, SEO metadata | Super Admin, người được cấp `cms.*` | P0 | Rich-text / block editor + live preview | Mobile block editor tối giản + preview WebView + SEO fields accordion | ✅ | ❌ | Dùng chung định dạng structured JSON (VD Tiptap/ProseMirror JSON) để hiển thị/sửa tốt cả 2 nền tảng |
| | Upload/quản lý thư viện media, draft, preview, publish/unpublish/archive | Người được cấp `cms.*` | P0 | Media grid + workflow toolbar | Camera/Gallery picker (auto-compress + strip EXIF) + workflow action bar | ✅ | ❌ | Chặn xuất bản nội dung chưa duyệt |
| **16. Leads / CRM** | Xem, lọc, phân công khách hàng tiềm năng từ form website | Super Admin, CM, nhân sự tuyển sinh | P0 | Pipeline table/Kanban | List/stage chips + assign sheet | ✅ | ❌ | Real-time notification khi có lead mới |
| | Ghi nhận lịch sử liên hệ (gọi/nhắn/hẹn học thử), cập nhật trạng thái, xuất dữ liệu | Nhân sự phụ trách Lead | P0 | Side panel timeline | Quick-call button + timeline ghi chú + status picker | 🟡 | ❌ | Cần bảng `lead_activities` |
| **17. Assets / Thiết bị Robotics** | Quản lý bộ kit, linh kiện, laptop, cấp phát theo cơ sở/lớp, báo hỏng/bảo trì | Super Admin, CM, AM, GV/TG (theo quyền) | ⚠️ | Inventory table + checkout modal | Quét mã QR/Barcode thiết bị để xuất/mượn/trả/báo hỏng | 🟡 (chỉ có tên menu) | ❌ | Cần xác nhận đưa vào P0 hay P1/P2 |
| **18. Báo cáo & Xuất dữ liệu** | Dashboard & báo cáo lọc theo ngày, cơ sở, NV, lớp, trạng thái (nhân sự, học vụ, điểm danh, công, lương) | Theo permission (`report.read_branch` / `org`) | P0 | Interactive charts + data table | Scrollable cards + mobile charts + filter sheet | ✅ | ❌ | Chung query/aggregation API |
| | Xuất báo cáo CSV / XLSX / PDF theo phạm vi quyền | Người có `report.export` | P0 | Download file | Server generate + OS Share Sheet | ✅ | ❌ | Ghi nhận `data_export_logs` |
| **19. Thông báo** | Trung tâm thông báo trong ứng dụng, đánh dấu đã đọc, mở thẳng bản ghi liên quan | Cả 6 vai trò | P0 | Bell popover + full page | Notification tab/center + deep link mở đúng screen | ✅ | ✅ | Đồng bộ trạng thái đã đọc tức thời Web↔Mobile |
| | Push notification (Mobile), Web Push (tùy chọn), Email notification, cấu hình tùy chọn nhận thông báo | Cả 6 vai trò | P1 (Push đề xuất P0) | Notification settings page | Notification settings + xin quyền Push OS | 🟡 | 🟡 | Cần bảng `device_tokens` & `notification_preferences` |
| **20. Cài đặt & Audit Log** | Xem & lọc nhật ký kiểm toán (ai, hành động, đối tượng, before/after, nền tảng Web/Mobile, lý do, IP) | Super Admin, Auditor (có `audit.read`) | P0 | Dense table + JSON diff drawer | Filterable timeline cards + diff viewer gọn | ✅ | ❌ | Chỉ đọc, bất biến hoàn toàn |
| | Cấu hình chính sách hệ thống (attendance window, ngưỡng GPS, yêu cầu báo cáo giảng dạy, chính sách xuất file) | Super Admin (theo quyền) | P0 | Grouped settings forms | Grouped mobile settings forms | ❌ | ❌ | Tránh hardcode trong code |

### Nguyên tắc thiết kế đảm bảo 100% Parity mà vẫn giữ UX Mobile mượt

1. **Điều hướng gợi ý cho Mobile App (thay cho 5 tab bị giới hạn hiện tại):**
   - **Tab 1 — Trang chủ (Home):** KPI nhanh theo vai trò, ca sắp tới/check-in 1 chạm (GV/TG), hoặc danh sách việc cần duyệt hôm nay (Quản lý/HR/Admin).
   - **Tab 2 — Lịch (Schedule):** Lịch cá nhân, lớp, cơ sở, lịch rảnh, đổi ca, tạo/xuất bản buổi dạy (tùy quyền).
   - **Tab 3 — Chấm công (Attendance):** Check-in/out GPS/QR, lịch sử, **+ tab con Hàng chờ duyệt ngoại lệ** (nếu có `attendance.review`).
   - **Tab 4 — Hộp thư / Phê duyệt (Inbox & Approvals):** Thông báo + tổng hợp yêu cầu chờ duyệt (đổi ca, nghỉ phép, ngoại lệ chấm công, bảng công, bảng lương). *(Hoặc Đào tạo nếu vai trò không có quyền duyệt).*
   - **Tab 5 — Menu / Quản trị (More):** Hiện đầy đủ mọi phân hệ còn lại theo đúng permission (`Cơ sở & Địa điểm`, `Nhân sự`, `Khóa học & Lớp`, `Đào tạo`, `Bảng công`, `Tính lương & Phiếu lương`, `CMS`, `Leads/CRM`, `Assets`, `Báo cáo`, `Vai trò & Quyền`, `Cài đặt & Audit`, `Hồ sơ cá nhân`).
2. **Chiến lược render dữ liệu phức tạp trên Mobile:**
   - **Data table rộng** → Card list hiển thị 3–5 trường chính + màn chi tiết + filter/sort bottom sheet (không cuộn ngang rối mắt).
   - **Calendar nhiều giáo viên** → Chế độ Agenda / Day-lane từng cột nhỏ + bộ lọc 1–2 cơ sở/lớp.
   - **Rich-text CMS** → Structured Block Editor JSON chung cho cả Web và Mobile (cùng schema rendering).
   - **Xuất PDF/XLSX/CSV** → Luôn sinh file phía server lưu tạm private bucket → trả signed URL (Web download trực tiếp, Mobile mở OS Share Sheet).
3. **Đồng bộ Web ↔ Mobile (Sync & Deep Link):**
   - Cùng cấu trúc route ngữ nghĩa (VD: `/attendance/exceptions/{id}`, `/payroll/runs/{id}`) để thông báo Push/Email/In-app mở đúng bản ghi trên cả trình duyệt lẫn App.
   - Dùng `version` cho optimistic locking: nếu HR sửa bảng công trên Web trong khi Quản lý vừa mở màn đó trên Mobile, khi bấm Duyệt sẽ báo xung đột và tải bản mới nhất chứ không ghi đè âm thầm.

---

## 8. Business Workflow Review

Đánh giá 9 quy trình trong `docs/WORKFLOWS.md` và các điểm đứt gãy/ngoại lệ thực tế còn thiếu:

| Quy trình | Điểm tốt | Khoảng trống / Ngoại lệ chưa được thiết kế |
|---|---|---|
| **1. Employee Onboarding** | Đủ bước tạo hồ sơ → mời → gán cơ sở/role → kỹ năng | Chưa nêu luồng **Offboarding** (chấm dứt hợp đồng: thu hồi phiên/role, bàn giao lớp sắp dạy, bàn giao bộ kit Robotics, giữ nguyên lịch sử chấm công & quyết toán lương cuối). Chưa nêu nhân sự *chưa kích hoạt tài khoản* có thể được xếp lịch tạm hay chưa. |
| **2. Availability & Scheduling** | Tách rõ *lịch rảnh ≠ ca chính thức*; có check overlap & revision history | Chưa định rõ: (a) Xử lý khi giáo viên không bấm `Acknowledge` đúng hạn; (b) **Hủy buổi dạy** (trước/sau giờ học — trả công thế nào?); (c) **Dạy bù (make-up session)**; (d) Nhân sự được gán khi chưa xác nhận lịch rảnh; (e) Lặp lại hàng tuần cho khóa 12–24 buổi. |
| **3. Shift Change / Replacement** | Đủ bước gửi → duyệt → đổi atomic → lưu lịch sử | Chưa định rõ: (a) Cần người thay thế **xác nhận đồng ý** trước khi quản lý duyệt hay quản lý chỉ định luôn? (b) Đổi ca **sát giờ / khẩn cấp** ai có quyền ghi đè? (c) Tách riêng luồng **đổi ca (swap)** vs **xin nghỉ phép (leave)** không có người thay sẵn. |
| **4. Teaching Attendance** | Rất chặt chẽ: server timestamp, geofence, accuracy, manual exception | Thiếu: (a) **Quên check-out** (auto-flag `Missing Check-out` sau X giờ để đưa vào review queue); (b) **Trường hợp mất mạng / hết pin ngay tại trường liên kết** (luồng gửi giải trình sau khi có mạng kèm bằng chứng ảnh/ghi chú); (c) Buổi dạy đổi địa điểm đột xuất; (d) Một giáo viên dạy **2 buổi liên tiếp tại cùng 1 cơ sở** (check-out buổi 1 và check-in buổi 2 có tự gợi ý/ràng buộc không?); (e) Hành vi kiểm tra trên **Web**. |
| **5. Training Attendance** | Tái sử dụng cùng mô hình attendance evidence | Chưa chốt: đào tạo trực tuyến (online/Zoom) có áp dụng GPS không? Người **dạy đào tạo nội bộ (facilitator)** chấm công và tính công theo loại nào? Có yêu cầu hoàn thành bài kiểm tra trước khi tự cập nhật `employee_skills`? |
| **6. Teaching Report** | Gắn chặt với session/class, phân tách GV/TG | Chưa nêu: **Deadline nộp báo cáo**, có **chặn tính công/timesheet** nếu chưa nộp báo cáo hay chỉ cảnh báo? Luồng quản lý trả lại yêu cầu sửa báo cáo (revision). |
| **7. Timesheet Close** | Tách rõ draft → review → submit → approve | Chưa nêu: (a) Deadline chốt công hàng kỳ & **freeze period** (chặn duyệt ngược ngoại lệ điểm danh cũ sau khi đã khóa công); (b) **Luồng khiếu nại công (dispute)** của nhân viên trước khi duyệt cuối; (c) Tách rõ trường hợp **trả lại (Return for correction)** và trạng thái. |
| **8. Payroll Run** | Lifecycle chuẩn (`Draft → Calculated → In Review → Approved → Locked → Exported`), bất biến sau lock | Chưa nêu: (a) Nhân sự mới vào/nghỉ giữa kỳ (proration); (b) Điều chỉnh hồi tố (retroactive rate change); (c) Trạng thái **`Returned/Rejected`** trong bước `In Review` và **`Cancelled`** khi tạo nhầm run; (d) **Tách riêng bước `Locked` và `Released to Employees` (phát hành payslip)**; (e) **Xử lý khi chi trả sai ngoài đời thực (void/reversal adjustment run)**; (f) Quy trình xử lý trường hợp cơ sở/tổ chức ít người không đủ 2 người tách biệt Preparer và Approver. |
| **9. Public Inquiry / Lead** | Rate-limit, lưu server, phân công, ghi nhận kết quả | Thiếu: (a) Chống trùng lead (cùng SĐT gửi 2 lần); (b) Phân công tự động theo cơ sở/khu vực phụ huynh chọn; (c) SLA theo dõi & cảnh báo lead quá hạn chưa gọi; (d) Luồng chuyển đổi `Lead → Học viên → Ghi danh lớp` (đã nói phase sau nhưng cần giữ `converted_student_id` nullable để mở rộng mượt); (e) Checkbox **đồng ý chính sách bảo mật (consent)** ngay trên form công khai. |

---

## 9. Recommended Improvements

### 9.1 Chốt một Single Shared Backend API Layer duy nhất (Quan trọng nhất)

Để đảm bảo **100% Feature Parity** và **cùng Business Logic**, mọi mutation và truy vấn nghiệp vụ nhạy cảm phải đi qua **một tầng Backend API duy nhất** (dùng chung cho cả `admin-web` lẫn `mobile`). Có 3 phương án để chủ dự án quyết định:

| Tiêu chí | Option A: Supabase Edge Functions (Deno/TS) + Postgres RPC | Option B: Dedicated Node/TS API (VD: Hono / Fastify) + Supabase (Auth/DB/Storage/RT) | Option C: PostgREST trực tiếp + Edge Functions chỉ cho workflow nặng |
|---|---|---|---|
| **Parity Web ↔ Mobile** | Tốt nếu cả 2 gọi chung `packages/api-client` | **Xuất sắc** — 1 REST/OpenAPI contract duy nhất cho Web & Mobile | Khó giữ nhất quán validation/error format giữa PostgREST và Edge Functions |
| **Giao dịch DB phức tạp (Payroll, Scheduling)** | Cần viết phần transaction chính trong PostgreSQL RPC (SQL/PLpgSQL) vì Edge Functions khó giữ transaction dài | **Rất mạnh** — transaction trực tiếp trong TS/SQL driver (pooler), dễ debug & unit test | Phân mảnh logic giữa SQL RPC và TS |
| **Cold start & Latency (20–50 user)** | Có thể có cold start nhẹ với Edge Function ít gọi | Ổn định, không cold start (nếu chạy always-on container nhỏ) | Nhanh cho CRUD đơn giản |
| **Xuất PDF/XLSX/CSV & Job nền** | Bị giới hạn thời gian/bộ nhớ/thư viện Node trên Deno | **Rất mạnh** — dùng được thư viện Node chuẩn và worker nền | Phụ thuộc thêm dịch vụ khác |
| **Độ phức tạp vận hành** | Thấp (all-in-one Supabase) | Trung bình (thêm 1 service triển khai, VD Fly.io/Railway/Render/Cloud Run) | Thấp nhưng dễ rối bảo mật |

> **Khuyến nghị kiến trúc (Architect Recommendation):** Nếu ưu tiên **tính nhất quán Payroll/Scheduling + xuất file PDF/XLSX + 100% Parity Web/Mobile + dễ test**, **Option B (Modular Monolith Node/TS API + Supabase Auth/PostgreSQL/RLS/Storage/Realtime)** thường cho độ sạch kiến trúc và tốc độ bảo trì dài hạn tốt nhất mà chi phí cho 20–50 nhân sự vẫn rất thấp. Nếu muốn **tối giản hạ tầng tuyệt đối** (chỉ 1 nhà cung cấp Supabase), chọn **Option A** nhưng bắt buộc bọc bằng `packages/api-client` và chuyển toàn bộ giao dịch atomicity (check-in/out, assign staff, close timesheet, lock payroll) vào PostgreSQL RPC được kiểm thử chặt. *(Không dùng Next.js Server Actions làm nơi chứa business logic nghiệp vụ!)*

### 9.2 Chuẩn hóa Monorepo & Chia sẻ Hợp đồng (Contract-First)

Đề xuất mở rộng nhẹ cấu trúc trong `ARCHITECTURE.md` §10:
- `packages/types`: Kiểu domain & DTO dùng chung.
- `packages/validation`: Zod schemas dùng chung giữa form Web, form Mobile và Backend validation.
- `packages/business-rules`: Logic thuần (không secret, không I/O) — tính xem trước trạng thái, định dạng tiền tệ VND, helper múi giờ, kiểm tra giao diện permission. *(Nguồn chân lý cuối cùng luôn chạy lại phía server!)*
- `packages/api-client`: Typed client SDK (sinh từ OpenAPI) dùng chung cho cả `admin-web` và `mobile`, tích hợp tự động `idempotency_key`, `request_id`, refresh token và chuẩn error handling.
- `packages/design-tokens`: Màu sắc, typography, spacing, status badge semantics thống nhất giữa Web & Mobile (không ép dùng chung component layout desktop/mobile).
- *(Tùy chọn)* `apps/api` (nếu chọn Option B).

### 9.3 Nâng cấp tính toàn vẹn Database & Thiết kế Payroll an toàn

1. Chuyển toàn bộ số tiền VND sang `bigint`; thời lượng công sang `duration_minutes` (integer) hoặc `numeric(10,4)`.
2. Bổ sung `organization_id` (và `branch_id` cho bản ghi phát sinh tại cơ sở) xuyên suốt để RLS nhanh, đơn giản và an toàn.
3. Thay polymorphic FK tự do bằng FK nullable tường minh + `CHECK (num_nonnulls(...) = 1)`.
4. Lưu snapshot tọa độ/bán kính/ngưỡng sai số/`computed_distance_m` tại thời điểm điểm danh.
5. Bổ sung bảng nối `payroll_run_inputs` để DB đảm bảo tuyệt đối không tính trùng 1 `timesheet_entry` vào 2 kỳ lương; tách rõ `locked_at` và `released_at` (phát hành phiếu lương).
6. Tách bảng `employee_private_profiles` (cột nhạy cảm HR) và `cms_team_profiles` (public có consent).
7. Bật PostGIS cho tính khoảng cách địa lý; khóa cứng bảng audit & bảng lương đã lock bằng quyền SQL + DB trigger.

### 9.4 Thiết kế Mobile Parity UX mà không làm nặng trải nghiệm giáo viên

- Áp dụng **Role-Adaptive Home** (trang chủ thích ứng vai trò) + **5-tab shell** (Home, Lịch, Chấm công, Hộp thư/Duyệt, Menu Quản trị đầy đủ).
- Mọi tính năng quản trị, tính lương, duyệt ngoại lệ, CMS, CRM, báo cáo, audit đều có đường dẫn đầy đủ trong tab Menu và Deep Link tương đương Web.
- Các tác vụ rủi ro cao trên Mobile (Lock Payroll, Publish Schedule, Deactivate Employee, Revoke Role) bắt buộc **màn xác nhận rõ tác động** + **step-up authentication** cho khóa lương/đổi quyền.

### 9.5 Chiến lược Đồng bộ Realtime & Offline thực tế

- **Chuẩn cache:** Dùng TanStack Query đồng nhất trên Web & Mobile, cấu hình invalidation chuẩn theo entity key.
- **Realtime:** Chỉ broadcast sự kiện nhẹ qua Supabase private channel (VD: `{ entity: "session", id, version, branch_id }`); client nhận tín hiệu sẽ tự fetch lại qua API có phân quyền (không đẩy dữ liệu lương/PII qua WebSocket).
- **Optimistic locking:** Mọi API `PATCH/APPROVE/LOCK` gửi kèm `expected_version`; server trả `409 Conflict` nếu Web và Mobile vừa sửa đồng thời.
- **Offline:** Cho phép cache *chỉ đọc* lịch dạy tuần hiện tại và lưu *bản nháp* báo cáo giảng dạy trên máy; **điểm danh khi mất mạng** không tự phê duyệt ngầm mà hiển thị rõ hàng chờ giải trình ngoại lệ kèm timestamp thiết bị (chỉ dùng tham khảo).

### 9.6 Vệ sinh tài liệu & Governance

- Hợp nhất và chỉ duy trì **1 nguồn sự thật duy nhất** tại `docs/` (sau khi chủ dự án duyệt, xử lý 2 file `MASTER_SPECIFICATION.md` và `STEM_ROBOTICS_MASTER_SPECIFICATION.md` trùng lặp).
- Tạo thư mục `docs/adr/` lưu các **Architecture Decision Records** (ADR-001: Single API Layer, ADR-002: Web–Mobile 100% Parity Strategy, ADR-003: VND & Time Precision, ADR-004: Payroll Immutability & Locking, ADR-005: Hosting Region & Privacy).
- Cập nhật đồng bộ `PROJECT_OVERVIEW.md`, `ARCHITECTURE.md`, `UI_UX_GUIDELINES.md`, `ROLE_PERMISSION_MATRIX.md`, `API_CONTRACT.md`, `DATABASE_SCHEMA.md`, `TEST_PLAN.md`, và `AGENTS.md` **trước khi bắt đầu viết code**.

---

## 10. Open Questions (Cần xác nhận trước khi lập trình)

> Các câu hỏi dưới đây gồm **các quyết định kiến trúc/phạm vi mới phát hiện** kết hợp với **các Blocker cốt lõi từ `OPEN_DECISIONS.md`** (những mục chưa thể tự suy đoán và sẽ chặn trực tiếp thiết kế DB/API nếu chưa chốt).

### A. Phạm vi sản phẩm & Feature Parity
1. **Phân hệ `Assets` (Bộ kit Robotics/Thiết bị)** có mặt trên menu Web ở `UI_UX_GUIDELINES.md` §3 sẽ nằm trong **Release 1 (P0)** hay hoãn sang **P1/P2**?
2. **Điểm danh học viên (`student_attendance`)** có nằm trong **Release 1 (P0)** không? (Hiện tài liệu chỉ thiết kế điểm danh *nhân viên*).
3. **Quản lý nghỉ phép (`leave_requests`)** có nằm trong **Release 1 (P0)** không?
4. Với **Public Website** (dành cho khách vãng lai/phụ huynh): Yêu cầu Parity 100% chỉ áp dụng cho nền tảng quản trị (bao gồm **CMS & Leads/CRM** trên cả Web và Mobile) + tùy chọn xem trước trang public trong Mobile, hay cần xây dựng app riêng cho khách/phụ huynh? *(Lưu ý: `PROJECT_OVERVIEW.md` §5 hiện đang xếp student/parent self-service portal vào non-goals).*
5. Hệ thống chỉ phục vụ **1 tổ chức nhiều cơ sở (Single-Org Multi-Branch)** hay có định hướng bán lại thành **SaaS đa trung tâm (Multi-Tenant)** trong tương lai?

### B. Quyết định Kiến trúc Kỹ thuật
6. **Chiến lược Backend API:** Chọn **Option A** (Supabase Edge Functions + Postgres RPC), **Option B** (Dedicated Node/TS Modular Monolith API như Hono/Fastify + Supabase Auth/DB/Storage/RT), hay phương án khác? *(Khuyến nghị cân nhắc Option B cho tính sạch & payroll/export).*
7. **Khu vực đặt máy chủ (Hosting Region):** Ưu tiên Singapore (`ap-southeast-1`) cho Supabase/API/Web hay có yêu cầu pháp lý bắt buộc lưu dữ liệu tại Việt Nam?
8. **Dịch vụ bên thứ ba:** Nhà cung cấp bản đồ (Google Maps / Mapbox / OpenStreetMap), nhà cung cấp Email, Push Notification (Expo Push Service), Error Monitoring (Sentry), và chống spam form public (Cloudflare Turnstile / reCAPTCHA)?
9. **Chính sách điểm danh trên Web:** Cho phép check-in/out GPS trên trình duyệt Web (kèm cảnh báo sai số Wi-Fi/IP cao → thường rơi vào `Pending Review`), hay có yêu cầu bắt buộc QR code kèm theo khi chấm công qua Web?
10. **Lưu trữ thiết bị Mobile:** Nhân sự dùng máy cá nhân (BYOD) hay máy công ty? Có bật sinh trắc học mở khóa local và yêu cầu phiên bản OS tối thiểu (Android/iOS) nào?

### C. Phân quyền, Ma trận vai trò & Kiểm soát nội bộ (SoD)
11. Xác nhận **bảng ma trận mặc định `6 vai trò × permission × scope`** (chủ dự án có muốn duyệt bản đề xuất chi tiết ngay ở vòng thiết kế kế tiếp không?).
12. Trong bối cảnh 20–50 nhân sự, nếu một cơ sở **chỉ có 1 quản lý** hoặc HR kiêm nhiệm: có cho phép cơ chế **Break-glass / Escalate lên Super Admin** để tránh tự duyệt chính mình không?
13. **Academic Manager** và **HR/Operations** được xem/quản lý dữ liệu ở phạm vi **cơ sở được phân công** hay **toàn tổ chức**?
14. **Super Admin** có mặc định xem/duyệt bảng lương và đơn giá lương hay phải tách riêng vai trò `Payroll Approver`?
15. Có cần tách riêng quyền **soạn nháp CMS (`cms.edit`)** và **xuất bản CMS (`cms.publish`)** không? Ai có quyền xuất dữ liệu học viên & nhân sự (đối chiếu `OPEN_DECISIONS.md` G.3)?

### D. Quy tắc Nghiệp vụ Chặn trực tiếp Schema & Payroll Engine (Từ `OPEN_DECISIONS.md` + bổ sung)
16. **Trường liên kết (Partner Schools):** Mỗi trường liên kết chỉ thuộc **1 cơ sở duy nhất** hay có thể **dùng chung giữa nhiều cơ sở**? (Quyết định có tạo `branch_locations` không).
17. **Duyệt lịch rảnh:** Quản lý có phải bấm `Approve/Reject` từng lịch rảnh hay chỉ cần xem để xếp ca (`OPEN_DECISIONS.md` B.2)? Có cần định biên GV/TG bắt buộc cho từng khóa học trước khi publish lịch không?
18. **Chính sách điểm danh:** Khung giờ mở check-in, ngưỡng trễ/về sớm, bán kính geofence mặc định, ngưỡng sai số GPS tối đa, có cần tự động gắn cờ `Missing Check-out`, và **bắt buộc quét QR ở địa điểm nào**? (`OPEN_DECISIONS.md` C.1–C.5).
19. **Báo cáo giảng dạy & Tính công:** Có **chặn không sinh công** nếu giáo viên chưa nộp báo cáo giảng dạy sau buổi học không?
20. **Cơ sở tính lương (`OPEN_DECISIONS.md` D.1–D.11):**
    - Chu kỳ trả lương (tháng/2 tuần/khác) và ngày chốt công?
    - Hình thức trả lương theo từng vai trò/loại hợp đồng: **Lương tháng (monthly)**, **theo giờ (hourly)**, **theo buổi (per session)**, hay **hỗn hợp**? *(Hiện tài liệu chưa mô hình lương tháng!)*
    - Quy tắc tính tiền khi: dạy đào tạo nội bộ, di chuyển liên cơ sở, làm thêm giờ (OT), buổi học bị hủy, dạy thay, đi muộn/về sớm?
    - Quy tắc **làm tròn** giờ công và tiền lương?
    - Phạm vi **thuế TNCN, BHXH/BHYT/BHTN và các khoản khấu trừ** có cần hệ thống tự tính trong Release 1 hay chỉ nhập tay khoản đã duyệt?
    - Có cần tách bước **Khóa bảng lương (`Locked`)** và **Phát hành phiếu lương cho nhân viên (`Released`)** không?
21. **Chính sách lưu trữ dữ liệu & pháp lý (`OPEN_DECISIONS.md` G.1–G.5):** Thời hạn lưu GPS thô, ảnh học viên, hồ sơ nhân sự, chứng từ lương; mục tiêu Backup RPO/RTO; và xác nhận đã có kế hoạch tham vấn cố vấn pháp lý/kế toán VN.
22. **Quản trị tài liệu & thương hiệu (`OPEN_DECISIONS.md` F.1–F.6):** Tên thương hiệu cuối, ngôn ngữ (tiếng Việt trước hay song ngữ từ đầu), và xác nhận giữ `docs/` làm nguồn duy nhất (gộp/lưu trữ bản `MASTER_SPECIFICATION.md` trùng lặp).

---

## 11. Proposed Development Roadmap

> **Nguyên tắc triển khai bắt buộc:** Mỗi giai đoạn nghiệp vụ là một **Vertical Slice hoàn chỉnh** bao gồm: *Database Migration → Shared API/Business Logic → Web UI → Mobile UI (100% Parity) → Unit/Integration/RLS/E2E Tests → Audit & Docs Update*. Tuyệt đối không dồn tính năng quản trị Mobile sang "giai đoạn sau".  
> *(Mốc thời gian dưới đây chỉ là ước lượng tương đối theo Phase để lập kế hoạch, phụ thuộc quy mô đội ngũ và tốc độ chốt `OPEN_DECISIONS`).*

```mermaid
flowchart LR
    P0["Phase 0: Chốt quyết định & Thiết kế (Không code)"]
    P1["Phase 1: Nền tảng, Auth, RBAC/RLS & Shell Web+Mobile"]
    P2["Phase 2: Tổ chức, Cơ sở, Nhân sự & Phân quyền"]
    P3["Phase 3: Khóa học, Lớp, Học viên, Lịch rảnh & Xếp lịch"]
    P4["Phase 4: Điểm danh GPS/QR, Ngoại lệ & Đào tạo"]
    P5["Phase 5: Bảng công, Tính/Duyệt/Khóa lương & Payslip"]
    P6["Phase 6: Public Web, CMS, Leads, Báo cáo, Hardening & Go-Live"]

    P0 --> P1 --> P2 --> P3 --> P4 --> P5 --> P6
```

| Phase | Mục tiêu & Hạng mục chính | Web + Mobile Parity Gate | Release / Quality Gate |
|---|---|---|---|
| **Phase 0: Discovery & Architecture Freeze** *(Ước lượng: 1–2 tuần)* | • Trả lời toàn bộ Open Questions ở mục 10<br>• Chốt Single Backend API Layer & viết ADRs<br>• Hoàn thiện ma trận `Role × Permission × Scope` mặc định<br>• Cập nhật đồng bộ toàn bộ tài liệu `docs/` (xóa mâu thuẫn Mobile Parity, Assets, Leave, Monthly Pay)<br>• Chốt SQL schema logic v2 + Payroll test fixtures + Legal/Accounting review checklist | Wireframe điều hướng 5-tab Mobile + Menu Quản trị + mapping toàn bộ 20 nhóm màn hình Web↔Mobile | Chủ dự án phê duyệt bằng văn bản: Architecture, DB Schema v2, Permission Matrix, Payroll Rules |
| **Phase 1: Foundation & Identity** *(Ước lượng: 2 tuần)* | • Scaffold monorepo + CI (lint, typecheck, test, secret scan)<br>• Môi trường Local / Staging / Prod tách biệt<br>• Migration nền tảng: organizations, profiles, employees, branches, locations, roles/permissions, audit_logs, idempotency_keys<br>• Auth, Session/Device revocation, MFA cho privilege roles, App version check | **Web & Mobile:** Đăng nhập/Đăng xuất, Quên MK, MFA, Quản lý phiên thiết bị, Role-adaptive Home shell, Deep-link routing, Push token registration | Test RLS default-deny pass 100%; test thu hồi phiên user inactive; không có secret trong bundle client |
| **Phase 2: Organization, HR & Capabilities** *(Ước lượng: 2 tuần)* | • CRUD tổ chức, cơ sở, địa điểm (PostGIS + geofence map picker), ngày lễ<br>• CRUD nhân sự, tách bảng dữ liệu nhạy cảm, onboarding/offboarding, gán đa cơ sở & đa vai trò<br>• Kỹ năng, chứng chỉ, tài liệu nhân sự (private storage + signed URL + EXIF strip) | **Web & Mobile:** Đầy đủ CRUD cơ sở/địa điểm (mobile có nút lấy GPS tại chỗ), CRUD nhân sự, gán vai trò/cơ sở, upload/scan chứng từ, quản lý quyền | Test cách ly dữ liệu theo cơ sở; test không lộ `employee_private_profiles` & salary data |
| **Phase 3: Education & Scheduling** *(Ước lượng: 3 tuần)* | • Khóa học/phiên bản/định biên GV-TG, lớp học, học viên, phụ huynh & consent (+ `student_attendance` nếu P0)<br>• Lịch rảnh (đơn lẻ & lặp lại), duyệt lịch rảnh<br>• Tạo/lặp buổi dạy, phân công, chống trùng lịch (advisory lock / busy slots), publish, revision history, đổi ca/nghỉ phép<br>• Đồng bộ Realtime & Optimistic locking (`version`) | **Web & Mobile:** Đầy đủ quản trị khóa/lớp/học viên, gửi/duyệt lịch rảnh, tạo/publish lịch dạy (Mobile Agenda/Day-lane), acknowledge, đổi ca/duyệt đổi ca, xuất ICS/CSV qua Share sheet | Test conflict overlap & định biên pass; test concurrency Web sửa vs Mobile sửa trả `409`; test deep link notification |
| **Phase 4: Attendance, Exceptions & Training** *(Ước lượng: 2.5–3 tuần)* | • Chính sách điểm danh động, PostGIS geofence snapshot, Check-in/out GPS (+ tùy chọn QR xoay vòng)<br>• Luồng ngoại lệ & điều chỉnh bất biến, tự gắn cờ `Missing Check-out`<br>• Đào tạo nội bộ (CRUD, đăng ký/gán, điểm danh, hoàn thành, liên kết kỹ năng)<br>• Báo cáo giảng dạy (kèm ảnh camera/storage) | **Web & Mobile:** Check-in/out trên cả **Mobile (native GPS/QR)** lẫn **Web (Browser Geolocation)**; hàng chờ duyệt ngoại lệ kèm mini-map; quản lý đào tạo & nộp/duyệt báo cáo giảng dạy | Test thiết bị Android/iOS thật + trình duyệt desktop; test chặn tự duyệt ngoại lệ; test idempotency duplicate check-in |
| **Phase 5: Timesheets & Payroll** *(Ước lượng: 3 tuần)* | • Work types, Pay profiles, effective-dated rate rules, pay components<br>• Sinh bảng công nháp, `branch_id` allocation, điều chỉnh, submit, approve, dispute<br>• Payroll run (`payroll_run_inputs` chống tính trùng), calculate/recalculate, approve, lock (step-up auth + DB trigger bất biến), adjustment run<br>• Xuất PDF/XLSX/CSV (sanitize CSV injection + `data_export_logs`), release & xem payslip | **Web & Mobile:** Cấu hình đơn giá/phụ cấp, tạo/duyệt bảng công, chạy/xem breakdown/duyệt/khóa/tạo adjustment run bảng lương, xuất file qua download/Share Sheet, phát hành & xem payslip cá nhân | **Golden test fixtures** đối soát chính xác 100% từng đồng VND; test DB chặn sửa bảng lương đã khóa; test quyền ẩn lương tuyệt đối với vai trò không phép |
| **Phase 6: Public Web, CMS, Leads, Reporting & Go-Live** *(Ước lượng: 2.5–3 tuần)* | • Public Website SEO/SSR/WCAG 2.2 AA (`apps/public-web`), form đăng ký chống spam (Turnstile + rate limit + consent)<br>• CMS (structured block editor, media library, preview, publish workflow, curated team profiles)<br>• Leads/CRM + `lead_activities`<br>• Dashboard & Báo cáo lọc nâng cao + Audit Log viewer + (`Assets` nếu được chọn P0)<br>• Hardening, Backup/Restore drill, Observability (PII scrubbing), Pilot run | **Web & Mobile:** Quản trị toàn bộ CMS, media, Leads/CRM, báo cáo, xuất file và Audit Log viewer trên cả Web và Mobile (cùng preview public page) | Security audit (no Critical/High); test **Web↔Mobile Parity E2E** toàn bộ 6 vai trò; diễn tập Restore backup thành công; chạy song song pilot 1 kỳ lương thật |

---

## Bước tiếp theo được khuyến nghị

1. **Chủ dự án phản hồi các câu hỏi mục 10** (ưu tiên 5 câu mục A về phạm vi, câu 6 về Backend API, và mục D về lương/công).
2. Sau khi chốt, tiến hành **cập nhật đồng bộ bộ tài liệu `docs/`** (tạo thêm `docs/adr/`, ma trận quyền mặc định `6 vai trò × permission × scope`, database schema v2 logic, API contract OpenAPI-ready) để đóng Phase 0.
3. Chỉ sau khi Phase 0 được phê duyệt rõ ràng mới bắt đầu scaffold dự án và triển khai Phase 1.
