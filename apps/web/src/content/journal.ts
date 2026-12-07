export type JournalStory = {
  slug: string
  section: string
  title: string
  dek: string
  opening: string
  paragraphs: readonly string[]
  productSku: string
  productName: string
}

/** Short editorial notes; all featured products use SKUs in the catalog media manifest. */
export const JOURNAL_STORIES: readonly JournalStory[] = [
  {
    slug: 'a-slower-first-page',
    section: 'Desk rituals',
    title: 'A slower first page',
    dek: 'A small note can make the start of a day feel more deliberate.',
    opening: 'Before the tabs and reminders, leave a little room for a thought that has not been sorted yet.',
    paragraphs: [
      'Keep a notebook within reach and write down one thing you want to give your attention to. It does not need to become a plan. A line or two is enough to make the moment your own.',
      'The Archive Notebook set is one option for that pause. The useful part is the habit of returning to a page, not a promise that paper will solve a busy day.',
    ],
    productSku: 'CR-07-04-01',
    productName: 'Archive Notebook set',
  },
  {
    slug: 'carry-only-the-next-thing',
    section: 'On the move',
    title: 'Carry only the next thing',
    dek: 'A lighter-feeling day often begins with choosing what can stay home.',
    opening: 'A bag is at its best when it gives the day somewhere to go, without asking you to bring every version of it along.',
    paragraphs: [
      'Take a moment before leaving to choose what belongs to this particular trip. A notebook for the train, a layer for the evening, or nothing more than the essentials can be enough.',
      'The Roam day backpack is part of the catalog’s everyday carry edit. This note is about making a considered choice; it makes no claim about capacity or weather performance.',
    ],
    productSku: 'CR-04-01-02',
    productName: 'Roam day backpack',
  },
  {
    slug: 'make-space-for-listening',
    section: 'Everyday pauses',
    title: 'Make space for listening',
    dek: 'A familiar album can turn a routine task into a quieter interval.',
    opening: 'Choose one record, playlist, or stretch of silence, then let it be the only thing asking for your attention for a few minutes.',
    paragraphs: [
      'There is no ideal soundtrack for everyone. The point is simply to notice what you chose and give it a little space, whether you are walking home or tidying a desk.',
      'Studio over-ear headphones appear in the catalog’s audio collection. The image is representative product-type photography for a fictional catalog item, rather than an exact model photograph.',
    ],
    productSku: 'CR-03-01-01',
    productName: 'Studio over-ear headphones',
  },
]

export function journalStoryBySlug(slug: string | undefined): JournalStory | undefined {
  return JOURNAL_STORIES.find((story) => story.slug === slug)
}

export function journalCatalogHref(sku: string): string {
  return `/catalog?q=${encodeURIComponent(sku)}`
}
