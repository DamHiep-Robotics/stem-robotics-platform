-- =============================================================================
-- Seed 001: Permissions Catalog v2.0 + 6 Editable Seed Preset Roles
-- Intentionally NO `availability.edit_others` permission (ADR-006).
-- Idempotent for local/staging setup.
-- =============================================================================

insert into public.organizations (id, name, timezone, currency)
values ('00000000-0000-0000-0000-000000000001', 'STEM Robotics Center', 'Asia/Ho_Chi_Minh', 'VND')
on conflict (id) do nothing;

insert into public.permissions (code, module_code, description_vi, is_sensitive, allowed_scopes) values
  ('organization.manage', 'iam', 'Quản lý cấu hình tổ chức', true, array['org']),
  ('policy.manage', 'iam', 'Quản lý chính sách động & SoD', true, array['org','branch']),
  ('branch.read', 'org', 'Xem thông tin cơ sở', false, array['branch','org']),
  ('branch.manage', 'org', 'Tạo/sửa/lưu trữ cơ sở', true, array['org']),
  ('location.read', 'org', 'Xem địa điểm & trường liên kết', false, array['assigned_class','branch','org']),
  ('location.manage', 'org', 'Quản lý địa điểm & geofence', false, array['branch','org']),
  ('user.invite', 'iam', 'Mời kích hoạt tài khoản', true, array['branch','org']),
  ('user.deactivate', 'iam', 'Vô hiệu hóa tài khoản', true, array['org']),
  ('role.assign', 'iam', 'Gán/thu hồi vai trò nhân sự', true, array['org']),
  ('permission.manage', 'iam', 'Chỉnh sửa ma trận quyền động', true, array['org']),
  ('audit.read', 'iam', 'Xem nhật ký kiểm toán', true, array['org']),
  ('employee.read', 'hr', 'Xem hồ sơ nhân sự cơ bản', false, array['own','branch','org']),
  ('employee.manage', 'hr', 'Quản lý hồ sơ nhân sự', false, array['branch','org']),
  ('employee.private.read', 'hr', 'Xem thông tin nhạy cảm/ngân hàng/CCCD', true, array['own','branch','org']),
  ('employee.private.manage', 'hr', 'Sửa thông tin nhạy cảm/ngân hàng/CCCD', true, array['branch','org']),
  ('employee.salary.read', 'payroll', 'Xem đơn giá & hồ sơ lương', true, array['own','branch','org']),
  ('employee.salary.manage', 'payroll', 'Cấu hình đơn giá & hồ sơ lương', true, array['org']),
  ('availability.submit', 'scheduling', 'Gửi lịch rảnh cá nhân', false, array['own']),
  ('availability.edit_own', 'scheduling', 'Sửa lịch rảnh của chính mình', false, array['own']),
  ('availability.review', 'scheduling', 'Duyệt/từ chối lịch rảnh (5 chế độ)', false, array['branch','org']),
  ('schedule.read', 'scheduling', 'Xem lịch dạy', false, array['own','assigned_class','branch','org']),
  ('schedule.create', 'scheduling', 'Tạo buổi dạy', false, array['branch','org']),
  ('schedule.assign', 'scheduling', 'Phân công nhân sự buổi dạy', false, array['branch','org']),
  ('schedule.publish', 'scheduling', 'Xuất bản lịch dạy', false, array['branch','org']),
  ('schedule.swap_request', 'scheduling', 'Yêu cầu đổi ca / dạy thay', false, array['own']),
  ('schedule.swap_review', 'scheduling', 'Duyệt đổi ca / dạy thay', false, array['branch','org']),
  ('leave.submit', 'leave', 'Gửi đơn xin nghỉ phép', false, array['own']),
  ('leave.read', 'leave', 'Xem đơn nghỉ phép', false, array['own','branch','org']),
  ('leave.review', 'leave', 'Duyệt/từ chối nghỉ phép', false, array['branch','org']),
  ('teaching_report.submit', 'edu', 'Nộp báo cáo giảng dạy chung của buổi', false, array['assigned_class']),
  ('teaching_report.read', 'edu', 'Xem báo cáo giảng dạy', false, array['assigned_class','branch','org']),
  ('teaching_report.review', 'edu', 'Rà soát báo cáo giảng dạy', false, array['branch','org']),
  ('teaching_report.waive_penalty', 'edu', 'Miễn/điều chỉnh khấu trừ báo cáo', true, array['branch','org']),
  ('student.attendance.read', 'edu', 'Xem điểm danh học viên', false, array['assigned_class','branch','org']),
  ('student.attendance.mark', 'edu', 'Điểm danh học viên (3 chế độ)', false, array['assigned_class','branch','org']),
  ('student.learning_log.write', 'edu', 'Viết nhật ký học tập học sinh', false, array['assigned_class']),
  ('attendance.check_in', 'attendance', 'Chấm công GPS/QR cá nhân', false, array['own']),
  ('attendance.read', 'attendance', 'Xem chấm công', false, array['own','branch','org']),
  ('attendance.review', 'attendance', 'Duyệt ngoại lệ chấm công', false, array['branch','org']),
  ('attendance.adjust', 'attendance', 'Điều chỉnh chấm công (kèm audit)', true, array['branch','org']),
  ('timesheet.read_own', 'payroll', 'Xem bảng công cá nhân', false, array['own']),
  ('timesheet.dispute.submit', 'payroll', 'Gửi khiếu nại bảng công', false, array['own']),
  ('timesheet.prepare', 'payroll', 'Lập & gửi duyệt bảng công', false, array['branch','org']),
  ('timesheet.approve', 'payroll', 'Duyệt bảng công', true, array['branch','org']),
  ('payroll.read_own', 'payroll', 'Xem phiếu lương đã phát hành', false, array['own']),
  ('payroll.read', 'payroll', 'Xem bảng lương', true, array['branch','org']),
  ('payroll.prepare', 'payroll', 'Tạo kỳ tính lương', true, array['org']),
  ('payroll.calculate', 'payroll', 'Chạy tính toán bảng lương', true, array['org']),
  ('payroll.approve', 'payroll', 'Duyệt bảng lương', true, array['org']),
  ('payroll.lock', 'payroll', 'Khóa bảng lương bất biến', true, array['org']),
  ('payroll.release_payslip', 'payroll', 'Phát hành phiếu lương cho nhân viên', true, array['org']),
  ('payroll.export', 'payroll', 'Xuất file bảng lương', true, array['org']),
  ('cms.read', 'cms', 'Xem nội dung CMS', false, array['branch','org']),
  ('cms.edit', 'cms', 'Soạn nháp CMS', false, array['branch','org']),
  ('cms.publish', 'cms', 'Xuất bản nội dung công khai', true, array['org']),
  ('lead.read', 'crm', 'Xem khách hàng tiềm năng', false, array['branch','org']),
  ('lead.manage', 'crm', 'Quản lý & chăm sóc Leads', false, array['branch','org']),
  ('asset.read', 'assets', 'Xem thiết bị Robotics (P1)', false, array['assigned_class','branch','org']),
  ('asset.manage', 'assets', 'Quản lý kho thiết bị (P1)', false, array['branch','org']),
  ('asset.assign', 'assets', 'Cấp phát/mượn/trả thiết bị (P1)', false, array['assigned_class','branch','org']),
  ('asset.report_issue', 'assets', 'Báo hỏng thiết bị (P1)', false, array['assigned_class','branch','org']),
  ('report.read', 'reports', 'Xem báo cáo', false, array['own','branch','org']),
  ('report.export', 'reports', 'Xuất báo cáo', true, array['branch','org']),
  ('data.export.employees', 'reports', 'Xuất dữ liệu nhân sự', true, array['org']),
  ('data.export.students', 'reports', 'Xuất dữ liệu học viên', true, array['branch','org'])
on conflict (code) do nothing;

-- 6 Editable Seed Preset Roles
insert into public.roles (organization_id, code, name, description, is_system_role, is_protected) values
  ('00000000-0000-0000-0000-000000000001', 'super_admin', 'Super Admin', 'Toàn quyền cấu hình, phân quyền động và giám sát hệ thống', true, true),
  ('00000000-0000-0000-0000-000000000001', 'center_manager', 'Center Manager', 'Quản lý vận hành theo cơ sở được phân công', true, false),
  ('00000000-0000-0000-0000-000000000001', 'academic_manager', 'Academic Manager', 'Quản lý chương trình, lớp học, lịch dạy và báo cáo giảng dạy', true, false),
  ('00000000-0000-0000-0000-000000000001', 'hr_operations', 'HR / Operations', 'Quản lý nhân sự, chấm công, bảng công và chuẩn bị bảng lương', true, false),
  ('00000000-0000-0000-0000-000000000001', 'teacher_coach', 'Teacher / Coach', 'Giảng dạy, chấm công, lịch rảnh, báo cáo lớp và học viên', true, false),
  ('00000000-0000-0000-0000-000000000001', 'teaching_assistant', 'Teaching Assistant', 'Hỗ trợ lớp học được phân công', true, false)
on conflict (organization_id, code) do nothing;

-- Default mobile app version policies
insert into public.app_version_policies (platform, min_supported_version, latest_version, update_mode) values
  ('ios', '0.1.0', '0.1.0', 'none'),
  ('android', '0.1.0', '0.1.0', 'none')
on conflict (platform) do nothing;

-- Default SoD policy (escalate_to_super_admin)
insert into public.policy_settings (organization_id, policy_key, value_json)
values (
  '00000000-0000-0000-0000-000000000001',
  'sod_mode',
  '{"mode": "escalate_to_super_admin"}'::jsonb
)
on conflict do nothing;
