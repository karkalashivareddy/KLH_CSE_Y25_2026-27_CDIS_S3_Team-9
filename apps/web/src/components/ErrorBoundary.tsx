import { Component, type ReactNode } from 'react'
import { Button } from './ui/Button'

type State = { failed: boolean }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): Partial<State> {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: import('react').ErrorInfo) {
    if (import.meta.env.DEV) console.error('React could not render this route', error, info.componentStack)
  }

  render() {
    if (this.state.failed) return <main className="error-screen" id="main-content">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <span className="eyebrow">PAGE RECOVERY</span>
      <h1>Something went wrong</h1>
      <p>The page could not be displayed. Please reload and try again.</p>
      <Button onClick={() => window.location.reload()}>Reload page</Button>
    </main>
    return this.props.children
  }
}
