const catalogPhotos = new Map<string, string>([
  ['CR-DESK-MAT', '/images/products/CR-DESK-MAT.webp'],
  ['CR-DESK-TRAY', '/images/products/CR-DESK-TRAY.webp'],
  ['CR-TRAVEL-POUCH', '/images/products/CR-TRAVEL-POUCH.webp'],
  ['CR-TRAVEL-TOTE', '/images/products/CR-TRAVEL-TOTE.webp'],
  // These source photographs match the named product type and are assigned
  // to one demo SKU each; they do not imply a manufactured Arc-specific model.
  ['CR-01-01-01', '/images/products/verified/arc-desk-mat-pexels-18156191.jpg'],
  ['CR-01-03-01', '/images/products/verified/arc-desk-tray-unsplash-1751564360679.jpg'],
  ['CR-01-04-01', '/images/products/verified/arc-laptop-stand-pexels-4792717.jpg'],
  ['CR-01-05-01', '/images/products/verified/arc-cable-organizer-pexels-20213730.jpg'],
])

export function merchandiseImage(sku: string): string | undefined {
  return catalogPhotos.get(sku)
}
