import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

/**
 * 页面级错误边界：某个模块渲染崩溃时只替换内容区，
 * 侧边栏与顶栏仍可用，用户可以切到别的模块继续使用。
 */
export class ErrorBoundary extends Component<
  { children: ReactNode; label?: string },
  { error: Error | null }
> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // 只保留一条可控日志，避免生产环境刷屏
    console.error('[ClassControl] 模块渲染失败', error.message, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="animate-rise">
        <div className="rounded-card border border-line bg-surface p-8">
          <p className="text-title3 text-ink">这个模块暂时打不开</p>
          <p className="mt-2 max-w-[52ch] text-subhead leading-relaxed text-muted">
            {this.props.label ? `「${this.props.label}」` : '当前页面'}渲染时出错了，其他模块不受影响。
            你可以先切换到别的页面，或重新加载后再试。
          </p>
          <details className="mt-3">
            <summary className="cursor-pointer text-footnote text-faint">查看错误信息</summary>
            <pre className="mt-2 overflow-auto rounded-panel bg-surface2 p-3 text-tiny text-muted">
              {this.state.error.message}
            </pre>
          </details>
          <div className="mt-5 flex gap-2.5">
            <button
              type="button"
              className="btn btn-primary h-10 px-4 text-footnote"
              onClick={() => this.setState({ error: null })}
            >
              重试
            </button>
            <button
              type="button"
              className="btn h-10 px-4 text-footnote"
              onClick={() => window.location.reload()}
            >
              重新加载
            </button>
          </div>
        </div>
      </div>
    );
  }
}
