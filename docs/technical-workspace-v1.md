# Technical workspace v1

Stacked on PR #342, no financial snapshot changes. A same-origin iframe follows the selected ticker and inherits guarded financial KPI text from the company profile. The original technical empty state is replaced by the workspace; governance retains its existing missing-data state.

OHLCV input: data/ohlcv/{SYMBOL}.json with symbol, price_unit VND, adjustment unadjusted, source string, bars ascending by date with numeric open/high/low/close/volume. Test fixture rejected without explicit preview flag; no fixture is committed. No authorized daily feed is yet configured. Do not interpolate quarterly prices or use mock data on production. Ownership metrics remain blank until verified data exists.

Local Chromium component tests with injected fixture: candlestick, line, range, RSI toggle, test-fixture rejection, no JS exceptions; full repository CI/browser regression and production not yet verified. FireAnt reference is the user screenshots; public chart page requires JS. No FireAnt code or data copied.
