import { Component } from 'react';

/** The last resort for a bug while drawing a page, instead of a blank screen. */
export class ErrorBoundary extends Component {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <div className="state state-error" role="alert">
        <h1>This page stopped working</h1>
        <p>Your saved records are not affected. Reload to continue.</p>
        <button type="button" className="button" onClick={() => window.location.reload()}>
          Reload
        </button>
      </div>
    );
  }
}
