import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BrandMark } from './BrandMark'

type AuthLayoutProps = {
  title: string
  children: ReactNode
  image?: string
  imageAlt?: string
  imageKicker?: string
  imageTitle?: ReactNode
}

export function AuthLayout({ title, children, image = '/images/hero/aurora-studio-1200.webp', imageAlt = 'A warm arrangement of everyday essentials', imageKicker = 'THE AURORA COLLECTION', imageTitle = <>Better essentials.<br/>Better everyday.</> }: AuthLayoutProps) {
  return <div className="page-content">
    <section className="auth-card aurora-auth-card">
      <div className="auth-art"><img src={image} alt={imageAlt} width="1200" height="800"/><div><span>{imageKicker}</span><h2>{imageTitle}</h2></div></div>
      <div className="auth-form-panel"><Link className="auth-back" to="/" aria-label="CloudResilience home"><BrandMark /></Link><span className="eyebrow">YOUR ACCOUNT</span><h1>{title}</h1>{children}</div>
    </section>
  </div>
}
