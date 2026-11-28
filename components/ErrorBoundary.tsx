import React, { ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  /** تغيير هذه القيمة يعيد ضبط الحدود (مثال: نتيجة تحليل جديدة) */
  resetKey?: unknown;
  onReset?: () => void;
  resetLabel?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * يلتقط أي خطأ أثناء عرض الواجهة ويعرض بدل الشاشة البيضاء
 * رسالة خطأ واضحة مع زر للتعافي.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  public state: State = { hasError: false, error: null };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info.componentStack);
  }

  public componentDidUpdate(prevProps: Props): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  private handleReset = (): void => {
    if (this.props.onReset) {
      this.props.onReset();
    }
    this.setState({ hasError: false, error: null });
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="bg-red-50 border-2 border-red-200 rounded-xl p-6 text-center my-6 max-w-4xl mx-auto">
          <AlertTriangle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <h3 className="font-bold text-red-800 text-lg mb-2">
            حدث خطأ غير متوقع أثناء عرض البيانات
          </h3>
          <p className="text-red-600 text-sm mb-1 font-mono" dir="ltr">
            {this.state.error?.message || 'Unknown error'}
          </p>
          <p className="text-red-400 text-xs mb-4">
            يمكنك إعادة المحاولة، وإن تكرر الخطأ فجرّب نموذجًا آخر من القائمة.
          </p>
          <button
            onClick={this.handleReset}
            className="bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            {this.props.resetLabel ?? 'إعادة المحاولة'}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
