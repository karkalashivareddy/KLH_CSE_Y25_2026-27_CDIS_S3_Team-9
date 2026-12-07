import { Link, useParams } from 'react-router-dom'
import { JOURNAL_STORIES, journalCatalogHref, journalStoryBySlug, type JournalStory } from '../content/journal'
import { productMedia } from '../lib/merchandiseImage'
import '../styles/journal.css'

function MediaNote({ status }: { status: string }) {
  const label = status === 'licensed-product-type-photo'
    ? 'Representative product-type photo'
    : status === 'generated-fictional-product-visualization'
      ? 'Fictional product visualization'
      : status === 'generated-concept-photo'
        ? 'Generated concept image'
        : 'Catalog image'
  return <span className="journal-media-note">{label}</span>
}

function StoryImage({ story, priority = false }: { story: JournalStory; priority?: boolean }) {
  const media = productMedia(story.productSku)
  if (!media) return <div className="journal-image-empty" role="img" aria-label={`Image unavailable for ${story.productName}`}>Image unavailable</div>

  return <div className="journal-image-wrap">
    <img
      className="journal-image"
      src={media.primary}
      srcSet={media.srcSet}
      sizes="(max-width: 680px) 100vw, (max-width: 1050px) 50vw, 33vw"
      width={media.width}
      height={media.height}
      alt={media.alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'low'}
      decoding="async"
    />
    <MediaNote status={media.status} />
  </div>
}

export function JournalPage() {
  return <div className="page-content aurora-journal">
    <header className="journal-heading journal-reveal">
      <span className="journal-kicker">AURORA / NOTES FOR EVERYDAY</span>
      <h1>Journal</h1>
      <p className="journal-lede">Small ideas for work, travel, and the spaces in between.</p>
    </header>
    <section className="journal-grid" aria-label="Journal stories">
      {JOURNAL_STORIES.map((story, index) => (
        <article className={`journal-card journal-reveal${index === 0 ? ' journal-card-featured' : ''}`} key={story.slug}>
          <Link className="journal-card-image-link" to={`/journal/${story.slug}`} aria-label={`Read ${story.title}`}>
            <StoryImage story={story} priority={index === 0} />
          </Link>
          <div className="journal-card-copy">
            <span className="journal-section-label">{story.section}</span>
            <h2><Link to={`/journal/${story.slug}`}>{story.title}</Link></h2>
            <p>{story.dek}</p>
            <Link className="journal-read-link" to={`/journal/${story.slug}`}>Read the story <span aria-hidden="true">↗</span></Link>
          </div>
        </article>
      ))}
    </section>
    {JOURNAL_STORIES.length === 0 && <section className="journal-empty" aria-label="No journal stories">
      <h2>New notes are on the way</h2>
      <p>There are no stories to read just yet.</p>
      <Link to="/catalog">Browse the collection</Link>
    </section>}
  </div>
}

export function JournalArticlePage() {
  const { slug } = useParams<{ slug: string }>()
  const story = journalStoryBySlug(slug)

  if (!story) return <div className="page-content aurora-journal journal-not-found">
    <span className="journal-kicker">AURORA / JOURNAL</span>
    <h1>This story is not here</h1>
    <p className="journal-lede">The link may have changed, or this note may no longer be available.</p>
    <Link className="journal-read-link" to="/journal">Back to the Journal <span aria-hidden="true">↗</span></Link>
  </div>

  return <article className="page-content aurora-journal journal-article">
    <nav className="journal-breadcrumb" aria-label="Breadcrumb">
      <Link to="/journal">Journal</Link><span aria-hidden="true">/</span><span>{story.section}</span>
    </nav>
    <header className="journal-article-heading journal-reveal">
      <span className="journal-section-label">{story.section}</span>
      <h1>{story.title}</h1>
      <p className="journal-lede">{story.dek}</p>
    </header>
    <div className="journal-article-image journal-reveal"><StoryImage story={story} priority /></div>
    <div className="journal-prose">
      <p className="journal-opening">{story.opening}</p>
      {story.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
    </div>
    <aside className="journal-product" aria-label="Product mentioned in this story">
      <StoryImage story={story} />
      <div>
        <span className="journal-section-label">From the catalog</span>
        <h2>{story.productName}</h2>
        <p>Catalog item <span className="journal-sku">{story.productSku}</span></p>
        <Link className="journal-read-link" to={journalCatalogHref(story.productSku)}>Find this item in the catalog <span aria-hidden="true">↗</span></Link>
      </div>
    </aside>
    <footer className="journal-article-footer"><Link to="/journal">← All Journal stories</Link></footer>
  </article>
}

export default JournalPage
