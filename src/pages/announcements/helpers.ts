import { useDataStore } from '@/store/dataStore';
import { rosterStudentId } from '@/core/roster';
import { ROLE_MAP, roleName } from '@/core/roles';
import type { RoleId, Student } from '@/types';
import type { Announcement, AnnouncementScope } from './types';
import { SCOPE_LABEL } from './types';

/** 当前名册（导入后即时生效，未导入时为化名种子数据） */
function roster(): Student[] {
  return useDataStore.getState().students;
}

/** 统一表单控件样式（对齐现有页面，仅引用设计 token，不写死色值） */
export const FIELD_CLASS =
  'h-[42px] w-full rounded-field border border-line bg-surface2 px-3 text-subhead text-ink outline-none transition-colors focus:border-accent focus:bg-surface';
export const TEXTAREA_CLASS =
  'w-full resize-none rounded-field border border-line bg-surface2 px-3 py-2 text-subhead text-ink outline-none transition-colors focus:border-accent focus:bg-surface';
export const LABEL_CLASS = 'mb-1 block text-footnote text-muted';

/** MM-DD HH:mm */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}`;
}

/** YYYY-MM-DDTHH:mm 用于 datetime-local 控件的初始值 */
export function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** datetime-local 控件值转回 ISO */
export function fromLocalInputValue(value: string): string {
  if (!value) return new Date().toISOString();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

export function isScheduled(a: Announcement): boolean {
  return new Date(a.publishAt).getTime() > Date.now();
}

/** 当前演示身份对应的学生 id（用于回执「已读」） */
export function viewerStudentId(role: RoleId): string {
  const holder = rosterStudentId(role);
  return holder || 'stu-30';
}

/** 某公告可见范围内的学生名单（用于回执统计与催读） */
export function audienceForScope(scope: AnnouncementScope, target: string): Student[] {
  const students = roster();
  switch (scope) {
    case 'class':
      return students;
    case 'dorm':
      return students.filter((s) => s.dorm === target);
    case 'role':
      return students.filter((s) => s.roles.includes(target as RoleId));
    case 'person':
      return students.filter((s) => s.id === target);
    default:
      return students;
  }
}

/** 可见范围的可读文案 */
export function scopeTargetLabel(scope: AnnouncementScope, target: string): string {
  const base = SCOPE_LABEL[scope];
  if (scope === 'class') return base;
  if (scope === 'dorm') return `寝室 ${target}`;
  if (scope === 'role') return `岗位 · ${roleName(target as RoleId)}`;
  const stu = roster().find((s) => s.id === target);
  return stu ? `个人 · ${stu.name}` : base;
}

/** 正文按段落渲染：空行分段，段内保留换行 */
export function renderParagraphs(content: string): string[] {
  return content.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
}

export function roleOfStudent(studentId: string): RoleId | null {
  const stu = roster().find((s) => s.id === studentId);
  return stu?.roles[0] ?? null;
}

export function studentName(studentId: string): string {
  return roster().find((s) => s.id === studentId)?.name ?? studentId;
}

export function roleShort(roleId: RoleId): string {
  return ROLE_MAP[roleId]?.short ?? roleName(roleId);
}
