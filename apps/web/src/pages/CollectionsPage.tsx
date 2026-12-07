import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError, getCollection, getCollections, type Product, type ProductCollection, type ProductCollectionDetail } from '../api'
import { productMedia } from '../lib/merchandiseImage'
import { formatCurrency } from '../lib/formatCurrency'
import './routes-collections.css'

function CollectionImage({ sku, name }: { sku: string | null | undefined; name: string }) {
  const media = sku ? productMedia(sku) : undefined
  if (!media) return <div className="collection-image-missing" role="img" aria-label={`No reviewed product image is available for ${name}`}>Image unavailable</div>
  return <img src={media.primary} srcSet={media.srcSet} sizes="(max-width: 680px) 90vw, 40vw" width={media.width} height={media.height} loading="lazy" decoding="async" alt={media.alt} />
}

function CollectionTile({ collection }: { collection: ProductCollection }) {
  return <Link className="collection-tile" to={`/collections/${collection.slug}`}>
    <div className="collection-tile-image"><CollectionImage sku={collection.coverSku} name={collection.title} /><span>{collection.productCount} {collection.productCount === 1 ? 'piece' : 'pieces'}</span></div>
    <div className="collection-tile-copy"><p className="collection-eyebrow">AURORA SIGNATURE EDIT</p><h2>{collection.title}</h2><p>{collection.description}</p><span className="collection-arrow">Explore edit <span aria-hidden="true">↗</span></span></div>
  </Link>
}

function ProductTile({ product }: { product: Product }) {
  const media = productMedia(product.sku)
  return <article className="collection-product">
    <Link className="collection-product-photo" to={`/products/${product.id}`} aria-label={`View ${product.name}`}>
      {media ? <img src={media.primary} srcSet={media.srcSet} sizes="(max-width: 680px) 46vw, (max-width: 1100px) 30vw, 22vw" width={media.width} height={media.height} loading="lazy" decoding="async" alt={media.alt} /> : <span className="collection-image-missing">Image unavailable</span>}
    </Link>
    <div className="collection-product-copy"><span>{product.category_name}</span><Link to={`/products/${product.id}`}><h2>{product.name}</h2></Link><strong>{formatCurrency(product.price, product.currency)}</strong><small className={product.available_quantity > 0 ? 'collection-stock' : 'collection-stock collection-stock-out'}>{product.available_quantity > 0 ? 'Available' : 'Currently unavailable'}</small></div>
  </article>
}

function LoadingCollection() {
  return <section className="collections-state" aria-busy="true"><p className="collection-eyebrow">AURORA SIGNATURE</p><h1>Finding your edit</h1><p role="status">Loading curated collections…</p><div className="collections-loading-grid" aria-hidden="true"><i /><i /><i /></div></section>
}

export function CollectionsPage() {
  const { slug } = useParams()
  const [attempt, setAttempt] = useState(0)
  const key = slug ? `detail:${slug}` : 'index'
  const [result, setResult] = useState<{ key: string; attempt: number; collections: ProductCollection[]; detail: ProductCollectionDetail | null; error: string } | null>(null)

  useEffect(() => {
    let active = true
    const keyForRequest = slug ? `detail:${slug}` : 'index'
    const onError = (cause: unknown) => {
      if (!active) return
      setResult({ key: keyForRequest, attempt, collections: [], detail: null,
        error: cause instanceof ApiError && cause.status === 404
          ? 'This collection is no longer published. Browse the current collections instead.'
          : 'Collections could not be loaded right now. Please try again.' })
    }
    if (slug) getCollection(slug).then((detail) => {
      if (active) setResult({ key: keyForRequest, attempt, collections: [], detail, error: '' })
    }).catch(onError)
    else getCollections().then((collections) => {
      if (active) setResult({ key: keyForRequest, attempt, collections, detail: null, error: '' })
    }).catch(onError)
    return () => { active = false }
  }, [slug, attempt])

  const currentResult = result?.key === key && result.attempt === attempt ? result : null
  if (!currentResult) return <main className="collections-page"><LoadingCollection /></main>
  if (currentResult.error) return <main className="collections-page"><section className="collections-state" role="alert"><p className="collection-eyebrow">A TEMPORARY INTERRUPTION</p><h1>We couldn’t load the collection</h1><p>{currentResult.error}</p><button type="button" className="collection-primary-button" onClick={() => setAttempt((value) => value + 1)}>Try again</button></section></main>

  const detail = currentResult.detail
  if (slug && detail) return <main className="collections-page">
    <nav className="collection-breadcrumb" aria-label="Breadcrumb"><Link to="/collections">Collections</Link><span aria-hidden="true">/</span><span>{detail.title}</span></nav>
    <header className="collection-hero"><p className="collection-eyebrow">THE AURORA SIGNATURE COLLECTIONS</p><h1>{detail.title}</h1><p>{detail.description}</p><span>{detail.productCount} {detail.productCount === 1 ? 'considered piece' : 'considered pieces'}</span></header>
    {detail.products.length ? <section className="collection-products" aria-label={`${detail.title} products`}>{detail.products.map((product) => <ProductTile key={product.id} product={product} />)}</section> : <section className="collections-empty"><h2>This edit is being assembled</h2><p>There are no published products in this collection yet. Browse the full catalog in the meantime.</p><Link className="collection-primary-button" to="/catalog">Explore all products</Link></section>}
    <Link className="collection-back-link" to="/collections">← Browse all collections</Link>
  </main>

  if (slug) return <main className="collections-page"><section className="collections-empty"><p className="collection-eyebrow">COLLECTION NOT FOUND</p><h1>This edit is unavailable</h1><p>It may have moved or is no longer published.</p><Link className="collection-primary-button" to="/collections">Browse collections</Link></section></main>
  return <main className="collections-page">
    <header className="collection-index-hero"><p className="collection-eyebrow">AURORA SIGNATURE</p><h1>Considered collections</h1><p>Distinct edits built around the way you work, travel, listen and live.</p></header>
    {currentResult.collections.length ? <section className="collection-index-grid" aria-label="Product collections">{currentResult.collections.map((collection) => <CollectionTile key={collection.id} collection={collection} />)}</section> : <section className="collections-empty"><h2>Collections are being prepared</h2><p>There are no published collections available yet.</p><Link className="collection-primary-button" to="/catalog">Explore all products</Link></section>}
  </main>
}

