import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Ha ocurrido un error inesperado.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAFA] text-[#0B0B0C] flex items-center justify-center p-8">
          <div className="max-w-lg w-full border border-[#E4E4E7] bg-white p-8 space-y-4">
            <h2 className="text-xl font-semibold tracking-tight">No se pudo completar la operación</h2>
            <p className="text-sm text-[#52525B] leading-relaxed">
              Se detuvo la acción para proteger los datos de tu colección. Puedes recargar el estudio para continuar.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#0B0B0C] text-white hover:bg-[#27272A] transition-colors"
            >
              Recargar estudio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
