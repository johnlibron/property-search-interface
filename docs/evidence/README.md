# Test evidence

Everything here is generated from the test suites, so it can be regenerated at any time.

## Videos (one per feature)

Recorded by the Playwright end-to-end tests against the real stack: the Rails API, the Sidekiq worker and a production build of the Next.js app. The run is slowed down, and the orange circle shows the mouse. Regenerate them with `make evidence`.

| Feature | Video | What it shows |
|---|---|---|
| Authentication (JWT) | [01-register-sign-out-and-sign-back-in.mp4](01-register-sign-out-and-sign-back-in.mp4) | A field error from the API, then registration. The session survives a reload (refresh cookie). Sign out, a wrong password, then signing back in |
| Search and filters | [02-filter-by-text-price-bedrooms-type-and-sort.mp4](02-filter-by-text-price-bedrooms-type-and-sort.mp4) | Text, price range, bedrooms, property type and sort. The URL updates, results are checked against each filter, a reload keeps the filters, then they're cleared |
| Infinite scroll | [03-loads-more-listings-while-scrolling-and-keeps-the-dom-small.mp4](03-loads-more-listings-while-scrolling-and-keeps-the-dom-small.mp4) | Pages load by cursor while scrolling, and fewer than 40 cards are ever in the DOM |
| | [03-reaches-the-end-of-a-short-result-list.mp4](03-reaches-the-end-of-a-short-result-list.mp4) | The end-of-results state |
| Watchlist | [04-save-properties-from-search-then-manage-the-watchlist.mp4](04-save-properties-from-search-then-manage-the-watchlist.mp4) | Save two properties from search, see them on the watchlist, remove one, reload |
| | [04-signed-out-visitors-are-asked-to-sign-in.mp4](04-signed-out-visitors-are-asked-to-sign-in.mp4) | Signed-out visitors are sent to sign in |
| Real-time updates (ActionCable) | [05-a-watched-property-s-price-drop-and-sale-show-up-live.mp4](05-a-watched-property-s-price-drop-and-sale-show-up-live.mp4) | A watched listing's price drops, then it sells, on the server. The card updates, a "↓" pill and toasts appear, and the watchlist shows the same state |
| | [05-anonymous-visitors-see-public-changes-on-search-results.mp4](05-anonymous-visitors-see-public-changes-on-search-results.mp4) | Signed-out visitors also see live price changes |
| Location search and saved searches | [06-search-near-a-suburb-save-it-and-reopen-it-later.mp4](06-search-near-a-suburb-save-it-and-reopen-it-later.mp4) | Within 5 km of a suburb, with distances shown. Save it, clear the filters, reopen it from the list, delete it |
| Loading, error and empty states | [07-shows-loading-error-with-retry-and-empty-states.mp4](07-shows-loading-error-with-retry-and-empty-states.mp4) | The API fails (simulated). Previous results stay dimmed while it retries, then an error with "Try again" that recovers. Then the empty state and "Clear filters" |
| Rate limiting | [08-repeated-failed-logins-are-rate-limited.mp4](08-repeated-failed-logins-are-rate-limited.mp4) | After five wrong passwords, the sixth attempt is refused even with the right password |

## Reports

| Report | Contents |
|---|---|
| [test-reports/rspec.txt](test-reports/rspec.txt) | Every RSpec example by name, with line and branch coverage |
| [test-reports/jest.txt](test-reports/jest.txt) | Every Jest + React Testing Library test, with per-file coverage |
| [test-reports/e2e.txt](test-reports/e2e.txt) | The Playwright run |
| [query-plans.md](query-plans.md) | `EXPLAIN (ANALYZE, BUFFERS)` for each search shape on 200,000 listings (`make perf`) |
