import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  override render() {
    if (this.state.hasError) {
      let friendly = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as { error?: string; operationType?: string };
        if (parsed.error) {
          friendly = `Erro de sincronização (${parsed.operationType || 'dados'}): ${parsed.error}`;
        }
      } catch {
        // Not JSON
      }

      return (
        <div className="min-h-screen bg-[#0B0E11] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#141A22] border border-white/10 rounded-xl p-6 space-y-4">
            <h1 className="text-xl font-semibold text-white">Algo interrompeu a partida</h1>
            <p className="text-sm text-slate-300 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#D4A843] text-[#0B0E11] text-sm font-semibold rounded-lg hover:bg-[#E2B955] transition-colors"
            >
              Recarregar Clube
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
