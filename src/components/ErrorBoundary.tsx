import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  compact?: boolean;
  resetKey?: string | number;
  onRecover?: () => void;
  recoverLabel?: string;
}

interface State {
  hasError: boolean;
  isChunkError: boolean;
}

function isDynamicImportError(error: Error): boolean {
  const msg = `${error.name} ${error.message}`.toLowerCase();
  return (
    msg.includes('dynamically imported module') ||
    msg.includes('failed to fetch') ||
    msg.includes('loading chunk') ||
    msg.includes('chunkloaderror') ||
    msg.includes('importing a module script failed')
  );
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, State> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, isChunkError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      isChunkError: isDynamicImportError(error),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, isChunkError: false });
    }
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, isChunkError: false });
  };

  render() {
    if (this.state.hasError) {
      const { compact = false, onRecover, recoverLabel = 'Volver a Sobres' } = this.props;
      const heading = this.state.isChunkError
        ? 'Esta sección tardó en cargar'
        : 'No se pudo mostrar esta vista';
      const body = this.state.isChunkError
        ? 'Tus cartas y tu progreso están intactos. Suele ocurrir al cambiar rápido de menú o con una conexión inestable.'
        : 'Tus cartas y tu progreso están intactos. Puedes reintentar abrir esta sección sin perder nada.';

      return (
        <div
          className={
            compact
              ? 'w-full py-12 px-4 flex items-center justify-center'
              : 'min-h-screen bg-[#FAFAFA] dark:bg-[#0D1017] text-[#0B0B0C] dark:text-[#F1F5F9] flex items-center justify-center p-6 sm:p-8'
          }
        >
          <div className="max-w-md w-full border border-[#DCE1E7] dark:border-[#2E3644] bg-white dark:bg-[#161A22] p-6 sm:p-8 space-y-4">
            <h2 className="text-lg font-semibold tracking-tight">{heading}</h2>
            <p className="text-sm text-[#525866] dark:text-[#9AA3AF] leading-relaxed">{body}</p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleRetry}
                className="px-4 py-2 text-sm font-medium bg-[#111316] dark:bg-[#FFE600] text-white dark:text-[#111316] hover:opacity-90 transition-opacity cursor-pointer"
              >
                Reintentar
              </button>
              {onRecover && (
                <button
                  type="button"
                  onClick={() => {
                    this.setState({ hasError: false, isChunkError: false });
                    onRecover();
                  }}
                  className="px-4 py-2 text-sm font-medium border border-[#CBD2D9] dark:border-[#343D4B] text-[#111316] dark:text-[#E2E8F0] hover:bg-[#F3F4F6] dark:hover:bg-[#1F2530] transition-colors cursor-pointer"
                >
                  {recoverLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-3 py-2 text-sm font-medium text-[#525866] dark:text-[#9AA3AF] hover:text-[#111316] dark:hover:text-white transition-colors cursor-pointer"
              >
                Recargar página
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
