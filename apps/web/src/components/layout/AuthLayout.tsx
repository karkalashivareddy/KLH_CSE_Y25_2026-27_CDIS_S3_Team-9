import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BrandMark } from './BrandMark'

type AuthLayoutProps = {
  title: string
  description?: string
  children: ReactNode
  image?: string
  imageAlt?: string
  imageKicker?: string
  imageTitle?: ReactNode
  imageDescription?: string
}

export function AuthLayout({ title, description, children, image = '/images/hero/aurora-studio-1200.webp', imageAlt = 'A warm arrangement of everyday essentials', imageKicker = 'THE AURORA COLLECTION', imageTitle = <>Better essentials.<br/>Better everyday.</>, imageDescription }: AuthLayoutProps) {
  return <div className="page-content">
    <section className="auth-card aurora-auth-card">
      <div className="auth-art"><img src={image} alt={imageAlt} width="1536" height="1024" fetchPriority="high"/><div><span>{imageKicker}</span><h2>{imageTitle}</h2>{imageDescription && <p>{imageDescription}</p>}</div><span className="auth-art-index" aria-hidden="true">AURORA&nbsp; / &nbsp;01</span></div>
      <div className="auth-form-panel"><Link className="auth-back" to="/" aria-label="CloudResilience home"><BrandMark /></Link><span className="eyebrow">YOUR ACCOUNT</span><h1>{title}</h1>{description && <p className="auth-description">{description}</p>}{children}</div>
    </section>
  </div>
}
