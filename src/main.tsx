import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface BoundaryState {
  error: Error | null;
}

class RootErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NEXUS OS fatal error:', error, info);
  }

  private handleResetAndReload = () => {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('nexus_os_v1_')) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore storage failures
    }
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#0b1220] p-6 text-slate-100">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900/90 p-6 shadow-2xl">
            <h1 className="text-lg font-semibold text-white">NEXUS OS hit a startup error</h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Something went wrong while rendering the desktop. You can reload or reset saved layout data.
            </p>
            <pre className="mt-3 max-h-36 overflow-auto rounded-lg border border-white/10 bg-black/40 p-3 font-mono text-[11px] text-rose-300">
              {this.state.error.message || String(this.state.error)}
            </pre>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-lg bg-[#0078d4] px-4 py-2 text-xs font-medium text-white hover:bg-[#106ebe]"
              >
                Reload NEXUS OS
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-slate-100 hover:bg-white/15"
              >
                Reset Saved Data
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <RootErrorBoundary>
    <App />
  </RootErrorBoundary>
);
