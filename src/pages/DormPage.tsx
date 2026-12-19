import { BedDouble, FileSpreadsheet, FileText, Trash2, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Chip, EmptyState, PageHeader } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/Modal';
import { canEdit } from '@/core/permissions';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useToastStore } from '@/store/toastStore';
import { api } from '@/api/client';
import { roleName } from '@/core/roles';
import { HYGIENE_PASS_LINE } from '@/core/constants';
import type { Student } from '@/types';

const SERIES_COLORS = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
];

interface ParsedRow {
  dorm: string;
  score: number;
  matched: boolean;
}

function LineChart({
  weeks,
  series,
}: {
  weeks: string[];
  series: { name: string; values: (number | null)[] }[];
}) {
  const width = 680;
  const height = 260;
  const pad = { left: 40, right: 16, top: 18, bottom: 34 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const min = 60;
  const max = 100;

  const x = (index: number) =>
    pad.left + (weeks.length <= 1 ? innerW / 2 : (innerW / (weeks.length - 1)) * index);
  const y = (value: number) => pad.top + innerH - ((value - min) / (max - min)) * innerH;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="学期卫生检查折线图">
      {[60, 70, 80, 90, 100].map((tick) => (
        <g key={tick}>
          <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} stroke="var(--line)" strokeWidth="1" />
          <text x={pad.left - 8} y={y(tick) + 4} textAnchor="end" fontSize="10" fill="var(--faint)">
            {tick}
          </text>
        </g>
      ))}
      {weeks.map((week, index) => (
        <text key={week} x={x(index)} y={height - 12} textAnchor="middle" fontSize="10" fill="var(--faint)">
          {week.replace('第 ', '').replace(' 周', '周')}
        </text>
      ))}
      {series.map((item, seriesIndex) => {
        const points = item.values
          .map((value, index) => (value == null ? null : `${x(index)},${y(value)}`))
          .filter(Boolean)
          .join(' ');
        const color = SERIES_COLORS[seriesIndex % SERIES_COLORS.length];
        return (
          <g key={item.name}>
            <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
            {item.values.map((value, index) =>
              value == null ? null : (
                <circle key={`${item.name}-${index}`} cx={x(index)} cy={y(value)} r="3" fill={color} />
              ),
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function DormPage() {
  const currentRole = useAppStore((s) => s.currentRole);
  const inspections = useDataStore((s) => s.inspections);
  const docs = useDataStore((s) => s.inspectionDocs);
  const addInspections = useDataStore((s) => s.addInspections);
  const removeInspection = useDataStore((s) => s.removeInspection);
  const addInspectionDoc = useDataStore((s) => s.addInspectionDoc);
  const removeInspectionDoc = useDataStore((s) => s.removeInspectionDoc);
  const toast = useToastStore((s) => s.push);

  const editable = canEdit('dorm', currentRole);
  const [students, setStudents] = useState<Student[]>([]);
  const [week, setWeek] = useState('第 13 周');
  const [preview, setPreview] = useState<ParsedRow[] | null>(null);
  const [docName, setDocName] = useState('');
  const [parsing, setParsing] = useState(false);
  const excelRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.listStudents().then(setStudents).catch(() => setStudents([]));
  }, []);

  const dorms = useMemo(() => Array.from(new Set(students.map((student) => student.dorm))).sort(), [students]);

  const weeks = useMemo(
    () => Array.from(new Set(inspections.map((item) => item.week))).sort((a, b) => weekNum(a) - weekNum(b)),
    [inspections],
  );

  const series = useMemo(() => {
    const avg = weeks.map((label) => {
      const values = inspections.filter((item) => item.week === label).map((item) => item.score);
      return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
    });
    const byDorm = dorms.slice(0, 4).map((dorm) => ({
      name: dorm,
      values: weeks.map((label) => {
        const record = inspections.find((item) => item.week === label && item.dorm === dorm);
        return record ? record.score : null;
      }),
    }));
    return [...byDorm, { name: '全班均值', values: avg }];
  }, [weeks, dorms, inspections]);

  const handleExcel = async (file: File) => {
    setParsing(true);
    try {
      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const book = XLSX.read(buffer, { type: 'array' });
      const sheet = book.Sheets[book.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true }) as unknown as string[][];
      if (!rows.length) throw new Error('工作表为空');

      const header = rows[0].map((cell) => String(cell ?? ''));
      const dormCol = header.findIndex((cell) => /寝室|宿舍/.test(cell));
      const scoreCol = header.findIndex((cell) => /分数|得分|成绩/.test(cell));
      if (dormCol < 0 || scoreCol < 0) throw new Error('未找到「寝室」或「分数」列，请检查表头');

      const parsed: ParsedRow[] = rows
        .slice(1)
        .map((row) => {
          const dorm = String(row[dormCol] ?? '').trim();
          const score = Number(String(row[scoreCol] ?? '').trim());
          return { dorm, score, matched: dorms.includes(dorm) };
        })
        .filter((row) => row.dorm && Number.isFinite(row.score));

      if (!parsed.length) throw new Error('没有解析到有效数据行');
      setPreview(parsed);
    } catch (error) {
      toast('解析失败', { tone: 'danger', desc: (error as Error).message });
    } finally {
      setParsing(false);
      if (excelRef.current) excelRef.current.value = '';
    }
  };

  const confirmImport = () => {
    if (!preview) return;
    addInspections(
      preview
        .filter((row) => row.matched)
        .map((row) => ({ week, dorm: row.dorm, score: row.score, fileName: 'excel' })),
    );
    if (docName) addInspectionDoc({ name: docName, week });
    toast('已导入本周检查结果', {
      tone: 'ok',
      desc: `匹配 ${preview.filter((row) => row.matched).length} 个寝室，${preview.filter((row) => !row.matched).length} 行未匹配`,
    });
    setPreview(null);
    setDocName('');
  };

  const totalDocs = docs.length;

  return (
    <div className="animate-rise">
      <PageHeader
        eyebrow="SECTION 05 · 宿舍"
        title="宿舍与卫生"
        desc="生活委员每周上传检查结果（Excel 登记表 + Word 公示），系统自动匹配本班寝室并生成学期折线图；其他岗位只读。"
        actions={<Chip tone={editable ? 'ok' : 'muted'}>{editable ? '可编辑' : '只读'}</Chip>}
      />

      {editable && (
        <Card className="mb-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="mb-1 block text-footnote text-muted">检查周次</span>
              <input
                value={week}
                onChange={(event) => setWeek(event.target.value)}
                className="h-[40px] w-[120px] rounded-field border border-line bg-surface2 px-3 text-subhead outline-none focus:border-accent focus:bg-surface"
              />
            </label>

            <div>
              <span className="mb-1 block text-footnote text-muted">Excel 登记表</span>
              <input
                ref={excelRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) handleExcel(file);
                }}
              />
              <Button size="sm" variant="ghost" disabled={parsing} onClick={() => excelRef.current?.click()}>
                <FileSpreadsheet size={14} /> {parsing ? '解析中…' : '选择 Excel'}
              </Button>
            </div>

            <div>
              <span className="mb-1 block text-footnote text-muted">Word 公示（可选）</span>
              <input
                ref={docRef}
                type="file"
                accept=".doc,.docx"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) setDocName(file.name);
                }}
              />
              <Button size="sm" variant="ghost" onClick={() => docRef.current?.click()}>
                <FileText size={14} /> {docName ? '已选择' : '选择文档'}
              </Button>
            </div>

            <p className="text-tiny leading-relaxed text-faint">
              表头需包含「寝室」与「分数」列；未匹配到本班寝室的记录会单独列出。
            </p>
          </div>
          {docName && <p className="mt-2 text-footnote text-accent">待归档文档：{docName}</p>}
        </Card>
      )}

      <Card className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-headline text-ink">学期卫生检查趋势</h2>
            <p className="mt-0.5 text-footnote text-muted">横轴周次，纵轴分数（60–100），前 4 个寝室 + 全班均值</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {series.map((item, index) => (
              <span key={item.name} className="flex items-center gap-1 text-tiny text-muted">
                <span
                  className="h-1.5 w-4 rounded-full"
                  style={{ background: SERIES_COLORS[index % SERIES_COLORS.length] }}
                />
                {item.name}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-3">
          {weeks.length ? (
            <LineChart weeks={weeks} series={series} />
          ) : (
            <EmptyState
              icon={<BedDouble size={20} />}
              title="还没有检查数据"
              desc="上传第一周的 Excel 登记表后，这里会自动生成折线图。"
            />
          )}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card padded={false}>
          <div className="flex items-center justify-between px-5 pb-2 pt-4">
            <h2 className="text-headline text-ink">检查记录</h2>
            <span className="text-tiny text-faint">{inspections.length} 条</span>
          </div>
          <div className="max-h-[360px] overflow-y-auto">
            <table className="w-full text-footnote">
              <thead className="sticky top-0 bg-surface2 text-tiny text-faint">
                <tr>
                  <th className="px-5 py-2 text-left font-normal">周次</th>
                  <th className="px-2 py-2 text-left font-normal">寝室</th>
                  <th className="px-2 py-2 text-left font-normal">分数</th>
                  <th className="px-5 py-2 text-right font-normal">操作</th>
                </tr>
              </thead>
              <tbody>
                {[...inspections]
                  .sort((a, b) => weekNum(b.week) - weekNum(a.week))
                  .map((record) => (
                    <tr key={record.id} className="border-t border-line">
                      <td className="px-5 py-2.5 text-muted">{record.week}</td>
                      <td className="px-2 py-2.5 text-ink">{record.dorm}</td>
                      <td className="px-2 py-2.5">
                        <Chip tone={record.score >= HYGIENE_PASS_LINE ? 'ok' : record.score >= 80 ? 'accent' : 'danger'}>
                          {record.score}
                        </Chip>
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        {editable ? (
                          <button
                            type="button"
                            onClick={() => removeInspection(record.id)}
                            aria-label="删除记录"
                            className="text-faint transition-colors hover:text-danger"
                          >
                            <Trash2 size={14} />
                          </button>
                        ) : (
                          <span className="text-tiny text-faint">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                {inspections.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-5 py-8 text-center text-muted">
                      暂无记录
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-headline text-ink">公示文档</h2>
            <span className="text-tiny text-faint">{totalDocs} 份</span>
          </div>
          <div className="mt-3 grid gap-2">
            {docs.map((doc) => (
              <div key={doc.id} className="flex items-center gap-2.5 rounded-panel bg-surface2 px-3 py-2.5">
                <FileText size={15} className="shrink-0 text-accent" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-footnote text-ink">{doc.name}</p>
                  <p className="text-tiny text-faint">
                    {doc.week} · {new Date(doc.at).toLocaleDateString('zh-CN')}
                  </p>
                </div>
                {editable && (
                  <button
                    type="button"
                    onClick={() => removeInspectionDoc(doc.id)}
                    aria-label="删除文档"
                    className="text-faint transition-colors hover:text-danger"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
            {docs.length === 0 && <p className="text-footnote text-muted">还没有上传公示文档</p>}
          </div>
          <p className="mt-3 text-tiny leading-relaxed text-faint">
            宿舍卫生仅生活委员可编辑；寝室长可提交本寝室自评；班长、团支书与其他岗位只读。
          </p>
        </Card>
      </div>

      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={`导入预览 · ${week}`}
        desc="确认后写入检查记录，并刷新学期折线图"
        width={560}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
              取消
            </Button>
            <Button size="sm" onClick={confirmImport}>
              <Upload size={14} /> 确认导入
            </Button>
          </>
        }
      >
        <div className="max-h-[320px] overflow-y-auto pb-2">
          <table className="w-full text-footnote">
            <thead className="text-tiny text-faint">
              <tr>
                <th className="py-1.5 text-left font-normal">寝室</th>
                <th className="py-1.5 text-left font-normal">分数</th>
                <th className="py-1.5 text-right font-normal">匹配</th>
              </tr>
            </thead>
            <tbody>
              {preview?.map((row) => (
                <tr key={row.dorm} className="border-t border-line">
                  <td className="py-2 text-ink">{row.dorm}</td>
                  <td className="py-2 text-muted">{row.score}</td>
                  <td className="py-2 text-right">
                    <Chip tone={row.matched ? 'ok' : 'danger'}>{row.matched ? '本班' : '未匹配'}</Chip>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-tiny leading-relaxed text-faint">
          未匹配的行不会写入；如果寝室号写法不同（如「A101」），请先在名册中统一。
        </p>
      </Modal>
    </div>
  );
}

function weekNum(label: string): number {
  const match = label.match(/\d+/);
  return match ? Number(match[0]) : 0;
}
