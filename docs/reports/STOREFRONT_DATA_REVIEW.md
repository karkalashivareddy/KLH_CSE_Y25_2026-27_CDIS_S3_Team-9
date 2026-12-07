# Storefront data review

Read-only catalog snapshot generated 2026-12-05T00:51:16.590Z. Source: `http://127.0.0.1:8080/api/v1/products`.

## Snapshot

- Products: 304; active categories: 13.
- Currency reported by API: INR.
- Product types derived from the first name token: 64. This is a naming heuristic, not an authoritative taxonomy.
- Product lines derived from the first name token: 53. This is a naming heuristic, not an authoritative taxonomy.
- Missing/blank descriptions: 0.
- Seed boilerplate descriptions explicitly label fictional demo designs: 300.
- Exact duplicate product names: 0.
- SKU-specific local media mappings matching current products: 47/304 (9 licensed product-type photos; 34 generated concept photos; 4 legacy demo assets).
- Remaining products use type-specific SVG studio artwork and need photography: 257.

## Derived product type and line breakdown

### Types

- Ambient light bar: 5
- Audio case: 5
- Bottle carrier: 5
- Bottle sleeve: 5
- Bound journal: 5
- Braided charging cable: 5
- Cable organizer: 5
- cable pouch: 1
- Camera strap: 5
- Card wallet: 5
- Catchall tray: 5
- Ceramic cup: 5
- Clip lamp: 5
- cotton tote: 1
- Crossbody bag: 5
- Day backpack: 5
- Desk lamp: 5
- desk mat: 1
- Desk mat: 5
- desk tray: 1
- Desk tray: 5
- Desktop folio: 5
- Desktop speaker: 5
- Docking station: 5
- Drawer divider set: 5
- Drawing pencil set: 5
- Everyday tote: 5
- Gym duffel: 5
- Headphone stand: 5
- Insulated bottle: 5
- Key organizer: 5
- Laptop sleeve: 5
- Laptop stand: 5
- Luggage organizer: 5
- Marker case: 5
- Mechanical keyboard: 5
- Monitor riser: 5
- Notebook set: 5
- Over-ear headphones: 5
- Packing cube set: 5
- Passport wallet: 5
- Phone stand: 5
- Portable lantern: 5
- Pour-over set: 5
- Protective phone case: 5
- Reading light: 5
- Recovery ball set: 5
- Rollerball pen: 5
- Shelf organizer: 5
- Sketchbook: 5
- Storage basket: 5
- Storage box: 5
- Tablet folio: 5
- Tool roll: 5
- Training towel: 5
- Travel tumbler: 5
- USB hub: 5
- Weekender duffel: 5
- Weekly planner: 5
- Wireless charging pad: 5
- Wireless earbuds: 5
- Wireless mouse: 5
- Yoga strap: 5
- Zip pouch: 5

### Name prefixes (candidate lines)

- Active: 5
- Arc: 5
- Archive: 5
- Balance: 5
- Calm: 5
- Canvas: 1
- Carry: 5
- Charge: 5
- Classic: 5
- Color: 5
- Compact: 10
- Contour: 5
- Craft: 5
- Daily: 10
- Dawn: 5
- Edition: 5
- Essential: 5
- Everyday: 6
- Felt: 1
- Field: 15
- Flex: 5
- Focus: 10
- Form: 5
- Frame: 5
- Grove: 5
- Halo: 5
- Haven: 5
- Journey: 5
- Living: 5
- Maker: 5
- Metro: 5
- Modular: 5
- Morning: 5
- Move: 5
- Oak: 1
- Open: 5
- Order: 5
- Portable: 5
- Precision: 5
- Quiet: 5
- Roam: 5
- Shield: 5
- Softline: 5
- Stack: 5
- Studio: 25
- Table: 5
- Task: 5
- Thermal: 5
- Trail: 10
- Transit: 5
- Travel: 5
- Waypoint: 5
- Woven: 5

## Pricing review candidates (no values changed)

The API returns INR for all 304 products. 170 demo prices are at least ₹7,000; this is a review threshold only, not proof of an incorrect price. The catalog does not publish cost, material, or pricing-policy evidence, so these values should be approved before any seed correction. Historical orders/payments must not be rewritten.

- Edition Tool roll (CR-12-05-05, Creative Tools): ₹13,345
- Craft Tool roll (CR-12-05-04, Creative Tools): ₹12,962.5
- Balance Recovery ball set (CR-11-05-05, Fitness & Lifestyle): ₹12,707.5
- Frame Tool roll (CR-12-05-03, Creative Tools): ₹12,580
- Edition Camera strap (CR-12-04-05, Creative Tools): ₹12,558.75
- Trail Recovery ball set (CR-11-05-04, Fitness & Lifestyle): ₹12,325
- Color Tool roll (CR-12-05-02, Creative Tools): ₹12,197.5
- Craft Camera strap (CR-12-04-04, Creative Tools): ₹12,176.25
- Focus Clip lamp (CR-10-05-05, Desk accessories): ₹12,070
- Studio Recovery ball set (CR-11-05-03, Fitness & Lifestyle): ₹11,942.5
- Balance Bottle carrier (CR-11-04-05, Fitness & Lifestyle): ₹11,921.25
- Maker Tool roll (CR-12-05-01, Creative Tools): ₹11,815
- Frame Camera strap (CR-12-04-03, Creative Tools): ₹11,793.75
- Edition Marker case (CR-12-03-05, Creative Tools): ₹11,772.5
- Softline Clip lamp (CR-10-05-04, Desk accessories): ₹11,687.5
- Active Recovery ball set (CR-11-05-02, Fitness & Lifestyle): ₹11,560
- Trail Bottle carrier (CR-11-04-04, Fitness & Lifestyle): ₹11,538.75
- Everyday Tablet folio (CR-09-05-05, Mobile Accessories): ₹11,432.5
- Color Camera strap (CR-12-04-02, Creative Tools): ₹11,411.25
- Craft Marker case (CR-12-03-04, Creative Tools): ₹11,390

## Description and duplicate-name review

- Missing descriptions: 0.
- Fictional-demo boilerplate: 300. The current catalog data itself describes these as fictional demo designs; this disclosure should remain visible in customer-facing product details.
- Exact duplicate names: 0.

## Recommendation

Use a separate, reversible, development-only seed update for any price, description, or naming cleanup. This audit is read-only and makes no catalog changes. Validate against a product-type pricing policy and preserve all order/payment snapshots.

