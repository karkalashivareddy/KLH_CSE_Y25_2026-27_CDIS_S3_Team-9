import { Link } from 'react-router-dom'

export function HomeCampaign() {
  return <section className="home-campaign" aria-labelledby="home-title" data-atmosphere="forest" data-story="hero">
        <div className="home-campaign-image"><img src="/images/hero/aurora-signature-campaign-1200.webp" srcSet="/images/hero/aurora-signature-campaign-640.webp 640w, /images/hero/aurora-signature-campaign-1200.webp 1200w" sizes="(max-width: 600px) calc(100vw - 40px), 55vw" width="1200" height="800" fetchPriority="high" alt="A forest-green tote, linen pouch, walnut tray and sage desk mat in warm window light" /><span className="campaign-index">AURORA SIGNATURE · WORK & EVERYDAY</span></div>
        <div className="home-campaign-copy"><span className="home-kicker"><i aria-hidden="true"/> AURORA SIGNATURE</span><h1 id="home-title">Make room<br/>for <em>better.</em></h1><p>A considered edit of everyday essentials for work, travel and home.</p><div className="home-actions"><Link className="home-primary-cta" to="/catalog">Explore the collection <span aria-hidden="true">↗</span></Link><a className="home-text-cta" href="#home-departments">Explore departments <span aria-hidden="true">↓</span></a></div><div className="home-campaign-foot"><span>WORK · TRAVEL · HOME</span></div></div>
      </section>
}
