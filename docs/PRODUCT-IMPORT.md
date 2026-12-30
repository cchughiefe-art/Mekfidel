# Product bulk import (PDF/CSV readiness)

Catalogue imports are prepared offline and loaded through the CMS data layer;
there is deliberately no public import endpoint.

## Accepted source columns
`name` or `model_number` (e.g. BG6), `price` (NGN), `stock`, optional
`sku`, `category`, `brand`, `description`, `image_url`, `compatibility`.

## Rules
- Model-number-only rows are resolved to a named product (brand + model +
  part type from the source section); ambiguous rows are held for owner
  confirmation instead of guessed.
- Compatibility is labelled supplier-listed unless bench-verified.
- Prices/stock are imported exactly as supplied; duplicates by SKU/model
  are merged and reported.
- Import runs as a reviewed batch: extract -> clean -> owner review list ->
  upsert -> live verification (count, prices, stock, spot-check pages).
