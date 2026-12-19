import { serverApi, ServerError } from '@/api/server';
import { useAnnouncementStore } from '@/pages/announcements/store';
import { useGradesStore } from '@/pages/grades/store';
import { useTaskStore } from '@/pages/tasks/store';
import { useAiStore } from '@/store/aiStore';
import { useAppStore } from '@/store/appStore';
import { useDataStore } from '@/store/dataStore';
import { useSessionStore } from '@/store/sessionStore';
import { changedPaths, mergeSnapshot, SYNC_PATHS } from '@/store/syncMerge';

/**
 * 班级数据同步层。
 *
 * 页面仍然读写本地 zustand（毫秒级响应），
 * 这里负责：登录后拉取云端快照、变更后防抖回写、定时拉取其他人的更新。
 * 云端存储由班长配置的 Gitee 仓库承载。
 */

interface Snapshot {
  version: number;
  classInfo: ReturnType<typeof useAppStore.getState>['classInfo'];
  workflowAutoApprove: boolean;
  auditLogs: ReturnType<typeof useAppStore.getState>['auditLogs'];
  data: {
    students: ReturnType<typeof useDataStore.getState>['students'];
    todos: ReturnType<typeof useDataStore.getState>['todos'];
    workflows: ReturnType<typeof useDataStore.getState>['workflows'];
    inspections: ReturnType<typeof useDataStore.getState>['inspections'];
    inspectionDocs: ReturnType<typeof useDataStore.getState>['inspectionDocs'];
    profileEntries: ReturnType<typeof useDataStore.getState>['profileEntries'];
    tickets: ReturnType<typeof useDataStore.getState>['tickets'];
    ledger: ReturnType<typeof useDataStore.getState>['ledger'];
    rollcalls: ReturnType<typeof useDataStore.getState>['rollcalls'];
  };
  announcements: ReturnType<typeof useAnnouncementStore.getState>['items'];
  tasks: ReturnType<typeof useTaskStore.getState>['items'];
  grades: ReturnType<typeof useGradesStore.getState>['exams'];
  /** 各岗位的 AI 风格提示词（随班级共享，API Key 仍只存本机） */
  aiPrompts?: ReturnType<typeof useAiStore.getState>['rolePrompts'];
}

let applying = false;
let pendingPush = false;
let debounce: number | undefined;
let poller: number | undefined;
let started = false;
let lastRevision = 0;
let lastPushed = '';
/** 最近一次与服务端对齐的快照，用来算出「这次改动了哪些模块」 */
let lastPushedData: unknown = null;
/** 首次拉取完成前禁止回写，避免用空快照覆盖云端数据 */
let bootstrapDone = false;

export function buildSnapshot(): Snapshot {
  const app = useAppStore.getState();
  const data = useDataStore.getState();
  return {
    version: 1,
    classInfo: app.classInfo,
    workflowAutoApprove: app.workflowAutoApprove,
    auditLogs: app.auditLogs.slice(0, 200),
    data: {
      students: data.students,
      todos: data.todos,
      workflows: data.workflows,
      inspections: data.inspections,
      inspectionDocs: data.inspectionDocs,
      profileEntries: data.profileEntries,
      tickets: data.tickets,
      ledger: data.ledger,
      rollcalls: data.rollcalls,
    },
    announcements: useAnnouncementStore.getState().items,
    tasks: useTaskStore.getState().items,
    grades: useGradesStore.getState().exams,
    aiPrompts: useAiStore.getState().rolePrompts,
  };
}

function applySnapshot(raw: unknown): void {
  if (!raw || typeof raw !== 'object') return;
  const snapshot = raw as Partial<Snapshot>;
  const data = (snapshot.data ?? {}) as Partial<Snapshot['data']>;
  applying = true;
  try {
    if (snapshot.classInfo) {
      useAppStore.setState({
        classInfo: snapshot.classInfo,
        className: snapshot.classInfo.className,
        term: snapshot.classInfo.term,
      });
    }
    if (typeof snapshot.workflowAutoApprove === 'boolean') {
      useAppStore.setState({ workflowAutoApprove: snapshot.workflowAutoApprove });
    }
    if (Array.isArray(snapshot.auditLogs)) {
      useAppStore.setState({ auditLogs: snapshot.auditLogs });
    }
    useDataStore.setState({
      ...(Array.isArray(data.students) ? { students: data.students } : {}),
      ...(Array.isArray(data.todos) ? { todos: data.todos } : {}),
      ...(Array.isArray(data.workflows) ? { workflows: data.workflows } : {}),
      ...(Array.isArray(data.inspections) ? { inspections: data.inspections } : {}),
      ...(Array.isArray(data.inspectionDocs) ? { inspectionDocs: data.inspectionDocs } : {}),
      ...(Array.isArray(data.profileEntries) ? { profileEntries: data.profileEntries } : {}),
      ...(Array.isArray(data.tickets) ? { tickets: data.tickets } : {}),
      ...(Array.isArray(data.ledger) ? { ledger: data.ledger } : {}),
      ...(Array.isArray(data.rollcalls) ? { rollcalls: data.rollcalls } : {}),
    });
    if (Array.isArray(snapshot.announcements)) {
      useAnnouncementStore.setState({ items: snapshot.announcements });
    }
    if (Array.isArray(snapshot.tasks)) {
      useTaskStore.setState({ items: snapshot.tasks });
    }
    if (Array.isArray(snapshot.grades)) {
      useGradesStore.setState({ exams: snapshot.grades });
    }
    if (snapshot.aiPrompts && typeof snapshot.aiPrompts === 'object') {
      useAiStore.setState({ rolePrompts: snapshot.aiPrompts });
    }
    // 用本地重建出的快照做基准，保证字段顺序与后续 buildSnapshot 一致
    const baseline = buildSnapshot();
    lastPushed = JSON.stringify(baseline);
    lastPushedData = baseline;
  } finally {
    applying = false;
  }
}

function schedulePush(): void {
  if (applying) return;
  pendingPush = true;
  if (debounce) window.clearTimeout(debounce);
  debounce = window.setTimeout(() => {
    debounce = undefined;
    void pushNow();
  }, 1200);
}

async function pushNow(): Promise<void> {
  const { token, storageReady } = useSessionStore.getState();
  if (!token || !storageReady || applying || !bootstrapDone) return;
  const snapshot = buildSnapshot();
  const serialized = JSON.stringify(snapshot);
  if (serialized === lastPushed) {
    pendingPush = false;
    return;
  }
  const changed = changedPaths(lastPushedData, snapshot);
  try {
    const result = await serverApi.putState(token, lastRevision, snapshot, changed.length ? changed : [...SYNC_PATHS]);
    lastRevision = result.revision;
    lastPushed = serialized;
    lastPushedData = snapshot;
    pendingPush = false;
  } catch (error) {
    if (error instanceof ServerError && error.code === 'CONFLICT') {
      // 对方刚写过：以云端为底，把自己的改动贴上去后重试一次
      const payload = (error.payload ?? {}) as { revision?: number; data?: unknown };
      const merged = mergeSnapshot(payload.data ?? null, snapshot, changed.length ? changed : [...SYNC_PATHS]);
      try {
        const retry = await serverApi.putState(
          token,
          Number(payload.revision ?? 0),
          merged,
          changed.length ? changed : [...SYNC_PATHS],
        );
        lastRevision = retry.revision;
        const mergedRemote = (retry.data ?? merged) as unknown;
        if (JSON.stringify(buildSnapshot()) === serialized) {
          // 重试期间本地没有新改动：把合并结果写回本机，其他模块的更新也一起落地
          applySnapshot(mergedRemote);
        } else {
          // 期间又有本地改动：保留本地版本，下一次防抖推送再带上这些改动
          lastPushed = JSON.stringify(mergedRemote);
          lastPushedData = mergedRemote;
        }
        pendingPush = false;
        return;
      } catch (retryError) {
        console.warn('[sync] 合并重试失败', (retryError as Error).message);
        return;
      }
    }
    // 同步失败不阻塞操作，下一次变更或轮询会重试
    console.warn('[sync] 写入失败', (error as Error).message);
  }
}

export async function pullNow(force = false): Promise<void> {
  const { token, storageReady } = useSessionStore.getState();
  if (!token || !storageReady) return;
  if (pendingPush && debounce) return;
  // 之前推送失败留下的改动先重试；失败就暂不拉取，避免云端旧数据覆盖本地未同步内容
  if (pendingPush && bootstrapDone) {
    await pushNow();
    if (pendingPush) return;
  }
  try {
    const remote = await serverApi.getState(token);
    if (!force && remote.revision <= lastRevision) {
      bootstrapDone = true;
      return;
    }
    if (!remote.data) {
      if (force) {
        // 班级刚初始化：清掉本机可能残留的上一份数据，保留班级身份
        applying = true;
        try {
          useDataStore.setState({
            students: [],
            todos: [],
            workflows: [],
            inspections: [],
            inspectionDocs: [],
            profileEntries: [],
            tickets: [],
            ledger: [],
            rollcalls: [],
          });
          useAnnouncementStore.setState({ items: [] });
          useTaskStore.setState({ items: [] });
          useGradesStore.setState({ exams: [] });
          useAiStore.setState({ rolePrompts: {} });
        } finally {
          applying = false;
        }
      }
      lastRevision = remote.revision;
      lastPushedData = null;
      bootstrapDone = true;
      return;
    }
    applySnapshot(remote.data);
    lastRevision = remote.revision;
    bootstrapDone = true;
    if (pendingPush) schedulePush();
  } catch (error) {
    if (error instanceof ServerError && (error.status === 401 || error.code === 'ROLE_DISABLED')) {
      // 登录失效或岗位被停用：清掉本机数据并回到登录页
      clearLocalData();
      useSessionStore.getState().logout();
      return;
    }
    console.warn('[sync] 拉取失败', (error as Error).message);
  }
}

/** 清空本机业务数据（退出登录 / 切换班级时调用） */
export function clearLocalData(): void {
  applying = true;
  try {
    useAppStore.setState({
      auditLogs: [],
      classInfo: { className: '', term: '', slogan: '', masterName: '', note: '' },
      workflowAutoApprove: false,
    });
    useDataStore.setState({
      students: [],
      todos: [],
      workflows: [],
      inspections: [],
      inspectionDocs: [],
      profileEntries: [],
      tickets: [],
      ledger: [],
      rollcalls: [],
    });
    useAnnouncementStore.setState({ items: [] });
    useTaskStore.setState({ items: [] });
    useGradesStore.setState({ exams: [] });
    useAiStore.setState({ rolePrompts: {} });
    lastRevision = 0;
    lastPushed = '';
    lastPushedData = null;
    bootstrapDone = false;
  } finally {
    applying = false;
  }
}

/** 登录成功后启动：立即拉一次，之后订阅本地变更并定时轮询 */
const unsubscribers: (() => void)[] = [];

function onVisible(): void {
  if (document.visibilityState === 'visible') void pullNow();
}

export function startSync(): void {
  if (started) {
    void pullNow(true);
    return;
  }
  started = true;
  unsubscribers.push(
    useAppStore.subscribe(() => schedulePush()),
    useDataStore.subscribe(() => schedulePush()),
    useAnnouncementStore.subscribe(() => schedulePush()),
    useTaskStore.subscribe(() => schedulePush()),
    useGradesStore.subscribe(() => schedulePush()),
    // 只有角色提示词会进入快照，API Key 仍留在本机
    useAiStore.subscribe(() => schedulePush()),
  );

  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', onVisible);
  poller = window.setInterval(onVisible, 20_000);
  void pullNow(true);
}

export function stopSync(): void {
  if (!started) return;
  started = false;
  unsubscribers.forEach((unsubscribe) => unsubscribe());
  unsubscribers.length = 0;
  document.removeEventListener('visibilitychange', onVisible);
  window.removeEventListener('focus', onVisible);
  if (poller) window.clearInterval(poller);
  poller = undefined;
  if (debounce) window.clearTimeout(debounce);
  debounce = undefined;
}
