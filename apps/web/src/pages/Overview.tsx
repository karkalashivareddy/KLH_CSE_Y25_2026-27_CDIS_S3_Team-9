import { OverviewShowcase } from '../components/showcase/OverviewShowcase'

/** Thin route entry; the showcase chunk is imported directly so App can lazy-load this route. */
export function OverviewPage() {
  return <OverviewShowcase />
}

export default OverviewPage
