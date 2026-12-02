import type { ReactNode } from 'react'

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return <div className="page-content">
    <section className="auth-card">
      <span className="eyebrow">CLOUDRESILIENCE ACCOUNT</span>
      <h1>{title}</h1>
      <div className="auth-aside"><span className="aurora" aria-hidden="true" /><span className="grid-backdrop" aria-hidden="true" /><strong>Secure by construction.</strong><small>Server-managed sessions · CSRF-protected writes · Backend authorization</small></div>
      {children}
    </section>
  </div>
}
