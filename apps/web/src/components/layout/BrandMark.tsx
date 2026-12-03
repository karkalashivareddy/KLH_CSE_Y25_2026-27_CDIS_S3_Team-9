type BrandMarkProps = { compact?: boolean; inverse?: boolean }

/** Original continuity mark shared by the storefront, account and footer. */
export function BrandMark({ compact = false, inverse = false }: BrandMarkProps) {
  return <span className={`cr-brand-lockup${compact ? ' is-compact' : ''}${inverse ? ' is-inverse' : ''}`}>
    <svg className="cr-brand-symbol" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path className="cr-mark-loop" d="M31.8 11.5A16 16 0 1 0 39.5 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path className="cr-mark-loop cr-mark-loop-alt" d="M18.2 36.5A16 16 0 1 0 10.5 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path className="cr-mark-cross" d="M24 15.5v17M15.5 24h17" fill="none" stroke="var(--brand-champagne, #d1b58a)" strokeWidth="2.2" strokeLinecap="round" />
      <circle className="cr-mark-core" cx="24" cy="24" r="2.2" fill="var(--brand-champagne, #d1b58a)" />
    </svg>
    {!compact && <span className="cr-brand-type"><span>Cloud<strong>Resilience</strong></span><small>AURORA SIGNATURE</small></span>}
  </span>
}
