import { Component, type ReactNode } from 'react'
import { Button } from './ui/Button'

type State = { failed: boolean; errorId: string }

function createErrorId() {
  try {
    return `ERR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
  } catch {
    return 'ERR-LOCAL'
  }
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false, errorId: 'ERR-LOCAL' }

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true, errorId: createErrorId() }
  }

  componentDidCatch() {
    // Deliberately no raw stack trace or third-party telemetry in the UI.
  }

  render() {
    if (this.state.failed) return <main className="error-screen" id="main-content">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <span className="eyebrow">WORKSPACE RECOVERY</span>
      <h1>Something went wrong</h1>
      <p>The page could not be displayed. No error details are shown in this demo.</p>
      <p className="error-id">Reference: <code>{this.state.errorId}</code></p>
      <Button onClick={() => window.location.reload()}>Reload workspace</Button>
    </main>
    return this.props.children
  }
}
