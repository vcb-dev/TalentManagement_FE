import type { Action, Resource } from '@/types/auth'

/**
 * Catalog quyền chức năng (id ổn định) — dùng cho UI cây + kiểm tra quyền.
 * Backend sau này có thể trả cùng id hoặc map sang bảng DB.
 */
export type PermissionScope = 'global'
export type PermissionKind = 'module' | 'function' | 'data_toggle'

export interface PermissionNode {
  id: string
  parentId: string | null
  label: string
  kind: PermissionKind
  scope: PermissionScope
  /** Quyền "Xem" bắt buộc khi bật quyền khác trong cùng nhóm (module) */
  mandatoryViewForModule?: string
  /** Tương thích PermissionGate cũ (action + resource) */
  legacy?: { action: Action; resource: Resource }
}

const nodes: PermissionNode[] = [
  { id: 'mod.home', parentId: null, label: 'Trang chủ', kind: 'module', scope: 'global' },
  {
    id: 'home.view',
    parentId: 'mod.home',
    label: 'Xem trang chủ',
    kind: 'function',
    scope: 'global',
  },

  {
    id: 'mod.dashboard',
    parentId: null,
    label: 'Tổng quan cá nhân',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'dashboard.view',
    parentId: 'mod.dashboard',
    label: 'Xem tổng quan cá nhân',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'view', resource: 'checklist' },
  },

  { id: 'mod.learning', parentId: null, label: 'Lộ trình học', kind: 'module', scope: 'global' },
  {
    id: 'learning.view',
    parentId: 'mod.learning',
    label: 'Xem lộ trình',
    kind: 'function',
    scope: 'global',
    mandatoryViewForModule: 'mod.learning',
  },
  {
    id: 'learning.edit_progress',
    parentId: 'mod.learning',
    label: 'Cập nhật tiến độ',
    kind: 'function',
    scope: 'global',
  },

  { id: 'mod.exam', parentId: null, label: 'Thi & kết quả', kind: 'module', scope: 'global' },
  {
    id: 'exam.view',
    parentId: 'mod.exam',
    label: 'Xem lịch thi & kết quả',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'view', resource: 'exam' },
    mandatoryViewForModule: 'mod.exam',
  },
  {
    id: 'exam.take',
    parentId: 'mod.exam',
    label: 'Làm bài thi',
    kind: 'function',
    scope: 'global',
  },

  { id: 'mod.kpi', parentId: null, label: 'KPI & OKR', kind: 'module', scope: 'global' },
  {
    id: 'kpi.view',
    parentId: 'mod.kpi',
    label: 'Xem KPI & OKR',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'view', resource: 'kpi' },
    mandatoryViewForModule: 'mod.kpi',
  },
  {
    id: 'kpi.edit_own',
    parentId: 'mod.kpi',
    label: 'Cập nhật KPI/OKR của tôi',
    kind: 'function',
    scope: 'global',
  },
  {
    id: 'kpi.team_view',
    parentId: 'mod.kpi',
    label: 'Xem KPI/OKR trong nhóm',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'view', resource: 'okr' },
  },
  {
    id: 'kpi.team_edit',
    parentId: 'mod.kpi',
    label: 'Sửa KPI/OKR trong nhóm',
    kind: 'function',
    scope: 'global',
  },
  {
    id: 'kpi.leader_review',
    parentId: 'mod.kpi',
    label: 'Quản lý chấm điểm trưởng nhóm',
    kind: 'function',
    scope: 'global',
  },
  {
    id: 'kpi.window_override',
    parentId: 'mod.kpi',
    label: 'HR cấu hình cửa sổ giao mục tiêu',
    kind: 'function',
    scope: 'global',
  },

  {
    id: 'mod.report',
    parentId: null,
    label: 'Báo cáo hàng tháng',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'report.view',
    parentId: 'mod.report',
    label: 'Xem báo cáo',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'view', resource: 'monthly_report' },
    mandatoryViewForModule: 'mod.report',
  },
  {
    id: 'report.edit',
    parentId: 'mod.report',
    label: 'Tạo & sửa báo cáo',
    kind: 'function',
    scope: 'global',
  },

  {
    id: 'mod.company',
    parentId: null,
    label: 'Công ty & Landing',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'company.landing.edit',
    parentId: 'mod.company',
    label: 'Chỉnh sửa nội dung trang giới thiệu công ty',
    kind: 'function',
    scope: 'global',
  },

  { id: 'mod.hr', parentId: null, label: 'Nhân sự (HR)', kind: 'module', scope: 'global' },
  {
    id: 'hr.employees.view',
    parentId: 'mod.hr',
    label: 'Xem danh sách nhân viên',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'view', resource: 'employee' },
    mandatoryViewForModule: 'mod.hr',
  },
  {
    id: 'hr.employees.create',
    parentId: 'mod.hr',
    label: 'Tạo nhân viên',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'create', resource: 'employee' },
  },
  {
    id: 'hr.employees.edit',
    parentId: 'mod.hr',
    label: 'Sửa nhân viên',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'edit', resource: 'employee' },
  },
  {
    id: 'hr.employees.deactivate',
    parentId: 'mod.hr',
    label: 'Ngưng hoạt động',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'deactivate', resource: 'employee' },
  },
  {
    id: 'hr.dept.view',
    parentId: 'mod.hr',
    label: 'Xem phòng ban',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'view', resource: 'department' },
  },
  {
    id: 'hr.org.manage',
    parentId: 'mod.hr',
    label: 'Quản lý phòng ban & nhóm',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'edit', resource: 'department' },
  },
  {
    id: 'hr.classes.view',
    parentId: 'mod.hr',
    label: 'Xem lớp học & học viên (chỉ xem)',
    kind: 'function',
    scope: 'global',
  },

  // Không nằm trong template role nào — BE migration cấp sẵn cho tài khoản admin dùng chung.
  {
    id: 'mod.checklist',
    parentId: null,
    label: 'Checklist nhân sự',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'checklist.manage',
    parentId: 'mod.checklist',
    label: 'Soạn mẫu checklist & xem mọi câu trả lời',
    kind: 'function',
    scope: 'global',
  },

  // Không nằm trong template role nào — BE migration cấp sẵn cho tài khoản admin dùng chung.
  // Xem lộ trình đào tạo không cần quyền: mọi nhân sự đăng nhập đều xem được lộ trình đang mở.
  {
    id: 'mod.course',
    parentId: null,
    label: 'Lộ trình đào tạo',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'course.manage',
    parentId: 'mod.course',
    label: 'Cấu hình lộ trình, khoá học, học phần & tài liệu',
    kind: 'function',
    scope: 'global',
  },

  // Không nằm trong template role nào — BE migration cấp sẵn cho tài khoản admin dùng chung.
  // Xem hoạt động không cần quyền: mọi nhân sự đăng nhập đều xem được.
  {
    id: 'mod.activity',
    parentId: null,
    label: 'Hoạt động trong tháng',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'activity.manage',
    parentId: 'mod.activity',
    label: 'Thêm / sửa / xoá hoạt động trong tháng',
    kind: 'function',
    scope: 'global',
  },

  // Không nằm trong template role nào — BE migration cấp sẵn cho tài khoản admin dùng chung.
  // Bình thường học viên tự đăng ký & giáo viên duyệt; quyền này để admin xếp / gỡ học viên trực tiếp.
  {
    id: 'mod.class_members',
    parentId: null,
    label: 'Xếp học viên vào lớp',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'class.members.manage',
    parentId: 'mod.class_members',
    label: 'Thêm / xoá học viên trong lớp học',
    kind: 'function',
    scope: 'global',
  },

  // Không nằm trong template role nào — BE migration cấp sẵn cho tài khoản admin dùng chung.
  // Chọn chức vụ trên hồ sơ vẫn theo `hr.employees.edit`; quyền này chỉ để sửa danh mục.
  {
    id: 'mod.position',
    parentId: null,
    label: 'Danh mục chức vụ',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'position.manage',
    parentId: 'mod.position',
    label: 'Thêm / sửa / ẩn / xoá chức vụ',
    kind: 'function',
    scope: 'global',
  },

  // Không nằm trong template role nào — BE migration cấp sẵn cho tài khoản admin dùng chung.
  // Giấy tờ trong hồ sơ từng nhân sự vẫn theo `hr.employees.edit`; quyền này để quản lý kho
  // tài liệu hành chính + đầu mục giấy tờ (và cũng sửa được giấy tờ trong hồ sơ).
  {
    id: 'mod.hr_documents',
    parentId: null,
    label: 'Tài liệu hành chính nhân sự',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'hr.documents.manage',
    parentId: 'mod.hr_documents',
    label: 'Quản lý kho tài liệu hành chính & đầu mục giấy tờ nhân sự',
    kind: 'function',
    scope: 'global',
  },

  // Không nằm trong template role nào — BE migration cấp sẵn cho tài khoản admin dùng chung.
  {
    id: 'mod.grading_config',
    parentId: null,
    label: 'Cấu hình chấm bài',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'grading.pass_score.manage',
    parentId: 'mod.grading_config',
    label: 'Đặt ngưỡng đạt bài phản tư (chung & từng đợt)',
    kind: 'function',
    scope: 'global',
  },

  // Không nằm trong template role nào — BE migration cấp sẵn cho tài khoản admin dùng chung.
  // Người có `manager.approvals` chỉ xem; quyền này mới đổi được cấp / sao của nhân sự.
  {
    id: 'mod.career',
    parentId: null,
    label: 'Cấp độ & sao nhân sự',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'career.level.edit',
    parentId: 'mod.career',
    label: 'Chỉnh sửa cấp độ & sao của nhân sự',
    kind: 'function',
    scope: 'global',
  },

  { id: 'mod.manager', parentId: null, label: 'Quản lý vận hành', kind: 'module', scope: 'global' },
  {
    id: 'manager.team.view',
    parentId: 'mod.manager',
    label: 'Xem tiến độ nhóm',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'view', resource: 'team' },
    mandatoryViewForModule: 'mod.manager',
  },
  {
    id: 'manager.classes',
    parentId: 'mod.manager',
    label: 'Quản lý lớp học',
    kind: 'function',
    scope: 'global',
  },
  {
    id: 'manager.review_submissions',
    parentId: 'mod.manager',
    label: 'Duyệt bài làm',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'view', resource: 'submission' },
  },
  {
    id: 'manager.exam_schedule',
    parentId: 'mod.manager',
    label: 'Lịch thi & chỉ định chấm',
    kind: 'function',
    scope: 'global',
  },
  {
    id: 'manager.approvals',
    parentId: 'mod.manager',
    label: 'Xem cấp độ & sao nhân sự',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'approve', resource: 'promotion' },
  },
  {
    id: 'manager.exercises',
    parentId: 'mod.manager',
    label: 'Bài tập lộ trình',
    kind: 'function',
    scope: 'global',
  },
  {
    id: 'manager.exam.classify',
    parentId: 'mod.manager',
    label: 'Phân loại bài thi',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'classify', resource: 'exam' },
  },

  { id: 'mod.bod', parentId: null, label: 'BOD — Tổng quan', kind: 'module', scope: 'global' },
  {
    id: 'bod.dashboard.view',
    parentId: 'mod.bod',
    label: 'Tổng quan nhân sự',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'view', resource: 'radar_chart' },
    mandatoryViewForModule: 'mod.bod',
  },
  {
    id: 'bod.ranking.view',
    parentId: 'mod.bod',
    label: 'Xếp hạng tập sự',
    kind: 'function',
    scope: 'global',
  },
  {
    id: 'bod.comparison.view',
    parentId: 'mod.bod',
    label: 'So sánh nhóm',
    kind: 'function',
    scope: 'global',
  },

  {
    id: 'mod.teacher',
    parentId: null,
    label: 'Giảng viên / Chấm thi',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'teacher.classes.view',
    parentId: 'mod.teacher',
    label: 'Xem lớp & thành viên',
    kind: 'function',
    scope: 'global',
    mandatoryViewForModule: 'mod.teacher',
  },
  {
    id: 'teacher.grade',
    parentId: 'mod.teacher',
    label: 'Chấm bài thi',
    kind: 'function',
    scope: 'global',
    legacy: { action: 'grade', resource: 'exam' },
  },

  {
    id: 'mod.admin_rbac',
    parentId: null,
    label: 'Phân quyền người dùng',
    kind: 'module',
    scope: 'global',
  },
  {
    id: 'admin.permissions.assign',
    parentId: 'mod.admin_rbac',
    label: 'Gán & chỉnh quyền nhân viên',
    kind: 'function',
    scope: 'global',
  },

  // Toggle cấp dữ liệu (ABAC) — lưu riêng trong dataScopeFlags
  {
    id: 'data.limit_orders',
    parentId: 'mod.manager',
    label: 'Giới hạn dữ liệu nhóm theo phụ trách',
    kind: 'data_toggle',
    scope: 'global',
  },
  {
    id: 'data.limit_reports',
    parentId: 'mod.report',
    label: 'Giới hạn báo cáo theo phụ trách',
    kind: 'data_toggle',
    scope: 'global',
  },

  { id: 'mod.reward', parentId: null, label: 'Thưởng KPI tháng', kind: 'module', scope: 'global' },
  {
    id: 'reward.threshold_view',
    parentId: 'mod.reward',
    label: 'Xem & cấu hình ngưỡng thưởng',
    kind: 'function',
    scope: 'global',
  },
  {
    id: 'reward.calculate',
    parentId: 'mod.reward',
    label: 'Tính thưởng KPI tháng',
    kind: 'function',
    scope: 'global',
  },
  {
    id: 'reward.record_view',
    parentId: 'mod.reward',
    label: 'Xem lịch sử thưởng',
    kind: 'function',
    scope: 'global',
  },
]

export const PERMISSION_NODES: readonly PermissionNode[] = nodes

/**
 * Thứ tự màn hình ở UI phân quyền (bám thứ tự luồng dùng như menu/sidebar).
 * Mỗi mục = một khối: tích = bật toàn bộ quyền con trong màn.
 */
export const PERMISSION_MODULE_IDS_UI_ORDER: readonly string[] = [
  'mod.home',
  'mod.dashboard',
  'mod.learning',
  'mod.exam',
  'mod.kpi',
  'mod.report',
  'mod.company',
  'mod.hr',
  'mod.checklist',
  'mod.course',
  'mod.activity',
  'mod.class_members',
  'mod.position',
  'mod.hr_documents',
  'mod.grading_config',
  'mod.career',
  'mod.manager',
  'mod.bod',
  'mod.teacher',
  'mod.admin_rbac',
  'mod.reward',
] as const

/**
 * Các màn/đường dẫn hiển thị cho người cấp quyền (tiếng Việt, theo ứng dụng hiện tại).
 * Dùng trên màn “Phân quyền” — không cần trùng 1-1 từng quyền hệ thống, mục tiêu là mô tả rõ khu vực người dùng sẽ thấy.
 */
export const PERMISSION_MODULE_UI_SCREENS: Readonly<Record<string, readonly string[]>> = {
  'mod.home': ['Trang chủ ứng dụng (/)'],
  'mod.dashboard': ['Tổng quan cá nhân (/dashboard)'],
  'mod.learning': ['Lộ trình học & checklist theo cấp (/learning-path, …)'],
  'mod.exam': [
    'Kết quả & lịch thi, phòng thi, làm bài (/exam, /exam/…, trừ khu vực chấm thi dành cho giảng viên /exam/grader)',
  ],
  'mod.kpi': [
    'KPI & OKR cá nhân (/kpi-okr)',
    'KPI & OKR trong nhóm — trưởng nhóm (/leader/kpi-okr, khi được cấp quyền nhóm)',
    'Duyệt KPI/OKR theo team (/manager/kpi-approval)',
    'Cửa sổ giao KPI/OKR theo tháng (/hr-admin/settings/kpi-windows, quyền HR)',
    'Phòng ban áp dụng danh mục KPI (/hr-admin/settings/kpi-catalog-allowlist, quyền HR)',
  ],
  'mod.report': [
    'Báo cáo KPI/OKR hàng tháng (/monthly-report, …)',
    'Kèm tùy chọn phạm vi dữ liệu: chỉ dữ liệu nhóm/người phụ trách (khi bật cờ tương ứng trong khối này)',
  ],
  'mod.company': [
    'Trang giới thiệu công ty công khai (/)',
    'Cấu hình nội dung (/hr-admin/settings/company-landing)',
  ],
  'mod.hr': [
    'Danh sách & hồ sơ nhân viên (/hr-admin, /hr-admin/$mãNhânViên)',
    'Cơ cấu phòng ban & nhóm (/hr-admin/org)',
    'Xem lớp học & danh sách học viên, không sửa (/manager/classes)',
  ],
  'mod.checklist': [
    'Soạn mẫu checklist & xem câu trả lời của mọi nhân sự (/checklists?tab=templates)',
    'Mục Checklist trong hồ sơ nhân sự (/hr-admin/$mãNhânViên)',
  ],
  'mod.course': [
    'Thêm / sửa / ẩn lộ trình, khoá học, học phần và tài liệu (/courses) — nhân sự không cần quyền này để xem',
  ],
  'mod.activity': [
    'Thêm / sửa / xoá hoạt động trong tháng (/activities) — nhân sự không cần quyền này để xem',
  ],
  'mod.class_members': [
    'Thêm / xoá học viên ngay trên thẻ lớp (/manager/classes) — cần kèm quyền vào trang lớp học',
  ],
  'mod.position': [
    'Danh sách chức vụ và quyền đi kèm (nút "Quản lý danh sách chức vụ" ở hồ sơ nhân sự, /hr-admin/$mãNhânViên)',
  ],
  'mod.hr_documents': [
    'Kho tài liệu hành chính và đầu mục giấy tờ (/hr-admin/documents)',
    'Thêm / sửa / xoá giấy tờ trong tab "Hồ sơ hành chính" của hồ sơ nhân sự (/hr-admin/$mãNhânViên)',
  ],
  'mod.grading_config': [
    'Ngưỡng đạt chung của bài phản tư và ngưỡng riêng từng đợt (/manager/exam-schedule) — cần kèm quyền vào trang Lịch thi',
  ],
  'mod.career': [
    'Sửa cấp độ & số sao ngay trên thẻ nhân viên (/manager/approvals) — cần kèm quyền xem trang này',
  ],
  'mod.manager': [
    'Xem nhóm & hồ sơ qua màn Nhân sự (/hr-admin) khi cần quyền xem nhóm',
    'Quản lý lớp học (/manager/classes)',
    'Duyệt bài nộp (/manager/review-submissions)',
    'Lịch thi, đề thi, màn chấm (/manager/exam-schedule, /manager/exam-papers, /manager/grading, …)',
    'Xem cấp độ & sao của nhân sự (/manager/approvals)',
    'Bài tập lộ trình cho nhóm (/manager/exercises)',
    'Phân loại bài thi, luồng thi theo cấp hình (trong ứng dụng thi, khi có quyền phân loại)',
    'Tùy chọn phạm vi: giới hạn dữ liệu vận hành theo người phụ trách (ABAC, không phải một URL riêng)',
  ],
  'mod.bod': [
    'Tổng quan nhân sự (/bod/dashboard)',
    'Xếp hạng tập sự (/bod/trainee-ranking)',
    'So sánh nhóm (/bod/team-comparison)',
  ],
  'mod.teacher': [
    'Lớp phụ trách (/teacher/classes)',
    'Khu vực chấm bài, kỳ thi dành cho giảng viên (/exam/grader, …)',
  ],
  'mod.admin_rbac': ['Gán & chỉnh quyền nhân viên (/permissions, màn bạn đang dùng)'],
  'mod.reward': ['Quản lý thưởng KPI tháng (/hr-admin/settings/rewards)'],
}

export function getModuleUiScreens(moduleId: string): readonly string[] {
  return PERMISSION_MODULE_UI_SCREENS[moduleId] ?? []
}

const byId = new Map(nodes.map((n) => [n.id, n] as const))

export function getPermissionNode(id: string): PermissionNode | undefined {
  return byId.get(id)
}

export function getChildNodeIds(parentId: string): string[] {
  return nodes.filter((n) => n.parentId === parentId).map((n) => n.id)
}

/** Các node module (cấp 1) */
export function getModuleRootIds(): string[] {
  return nodes.filter((n) => n.kind === 'module' && n.parentId === null).map((n) => n.id)
}

/** Module roots theo thứ tự UI; thêm ở cuối mọi id có trong catalog nhưng chưa có trong bảng thứ tự. */
export function getModuleRootIdsInUiOrder(): string[] {
  const roots = new Set(getModuleRootIds())
  const ordered: string[] = []
  for (const id of PERMISSION_MODULE_IDS_UI_ORDER) {
    if (roots.has(id)) ordered.push(id)
  }
  for (const id of roots) {
    if (!ordered.includes(id)) ordered.push(id)
  }
  return ordered
}

export function countFunctionsUnderModule(moduleId: string): { total: number; leaves: string[] } {
  const leaves: string[] = []
  const walk = (pid: string) => {
    for (const n of nodes) {
      if (n.parentId !== pid) continue
      if (n.kind === 'function') leaves.push(n.id)
      else if (n.kind === 'module') walk(n.id)
    }
  }
  walk(moduleId)
  const toggleUnder = nodes
    .filter((n) => n.kind === 'data_toggle' && n.parentId === moduleId)
    .map((n) => n.id)
  return { total: leaves.length + toggleUnder.length, leaves: [...leaves, ...toggleUnder] }
}
