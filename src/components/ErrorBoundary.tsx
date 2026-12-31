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
      message: error?.message || 'Произошла непредвиденная ошибка интерфейса.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-paper text-ink flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-sheet border border-rule rounded-xl p-8">
            <h1 className="font-display text-3xl font-semibold mb-3">Не удалось отобразить страницу</h1>
            <p className="text-sm text-graphite mb-6 leading-relaxed">
              Попробуйте обновить приложение. Если ошибка повторится, вернитесь к главному разделу.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-saffron-solid text-white rounded-lg hover:bg-saffron-hover transition-colors whitespace-nowrap cursor-pointer"
            >
              Перезагрузить
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
