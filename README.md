# Stablecoin Footprint

[Explore the dashboard](https://ddeeevv.github.io/stablecoin-footprint/) · [Daily network observations](snapshot.json) · [Calculation tests](metrics.test.js)

Track the global USD stablecoin market, compare twelve coins against a configurable peg threshold, and inspect where tokens circulate across five networks.

![Global market, peg watch and searchable token explorer](preview.png)

## Try a research workflow

1. In **Market**, choose a period from seven days to one year. Sort by supply growth to separate issuance changes from price deviations. Star assets to save a watchlist in this browser.
2. In **Peg monitor**, select a threshold from 5 to 100 basis points. Orange shows a daily observation below the band, blue above, green inside, and grey missing. A deviation exactly on the boundary counts as a breach.
3. Open a coin to inspect its worst deviation, daily chart and circulating supply. In the calculator, 10,000 units at $0.95 show a $500 shortfall against face value. This excludes slippage, fees and redemption terms.
4. In **Networks**, compare market share, dollar value and the latest token balances across Ethereum, Tron, Solana, Base and Arbitrum.
5. Export the filtered coin histories or network time series to CSV. Saved coins and the threshold stay in local storage. Scenario inputs stay in memory.

![Daily deviation history with a 25 basis point threshold](peg-monitor.png)

## Data quality

The collector checks [DeFiLlama global and network series](https://stablecoins.llama.fi/stablecoincharts/all), [daily price observations](https://stablecoins.llama.fi/stablecoinprices) and individual supply records. Global value includes all tracked USD-pegged assets. Coin rankings cover a fixed sample. Each coin's estimated value is its circulating units multiplied by its daily price. The network view has a separate denominator. [Token artwork credits](ICON_SOURCES.md).

A 90-day change uses two endpoints 90 days apart. Breach counts consider the last 90 daily prices. Missing observations are excluded from denominators, break consecutive runs and leave chart gaps. For example, the original price feed has a gap on May 10, 2026. Stale snapshots are flagged after three days. Daily samples cannot capture every intraday deviation or establish reserve quality. Thresholds are local visual filters without external notifications.

## A finding from the first snapshot

Across the 365 daily intervals ending December 28, 2026 UTC, the five-network sample contracted by **$27.45 billion**. Tron gained **$9.89 billion**, increasing its share by **7.48 percentage points**. The shrinking denominator amplified that share gain.

| Network | Ending value | Change | Share shift |
| --- | ---: | ---: | ---: |
| Ethereum | $130.89B | −$29.78B | −5.54 pp |
| Tron | $90.22B | +$9.89B | +7.48 pp |
| Solana | $12.63B | −$2.68B | −0.46 pp |
| Base | $5.07B | +$0.48B | +0.39 pp |
| Arbitrum | $2.98B | −$5.37B | −1.87 pp |

The table and figures describe the first release. The interactive view follows the latest validated snapshot.

## How to read the network chart

- Choose a lookback, then toggle **Share** and **USD**. Hover or use the arrow keys to read a specific day.
- Each daily share divides a network's USD value by the combined value of these five networks. Share shift compares the first and last shares in percentage points.
- Effective network count is the reciprocal of the Herfindahl index, **1 / Σ share²**. Five equally sized networks score 5. A score of 2.30 means the observed concentration matches roughly 2.3 equally sized networks.

## Source and limits

[DeFiLlama Stablecoins](https://defillama.com/stablecoins) → Python validation → daily USD observations → interactive network comparison.

The collector reads [network history](https://stablecoins.llama.fi/stablecoincharts/Ethereum) and selects `totalCirculatingUSD.peggedUSD`, rounded to the nearest dollar. Duplicate dates, gaps and nonpositive observations stop the update. These five networks are a fixed sample. Values can change through issuance, redemption, bridging, market prices and provider revisions. The observations alone cannot establish capital transfers or identify who moved funds.

## Run locally

Python 3.10+, curl and a browser. Node 20+ runs the JavaScript tests. No API keys or package installation required.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://127.0.0.1:8000). The included snapshot works offline. To rebuild and verify it, run the following from the repository root.

```sh
python3 update.py --end 2026-12-28
python3 -m unittest
node --test metrics.test.js
```

Omit `--end` for the latest completed UTC day. Historical API revisions may change a rebuild. The first Git commit preserves the original observations.

## Operations

GitHub Actions runs the tests on code changes and schedules a daily refresh at 07:42 UTC. Each snapshot covers 365 intervals and one baseline observation. The updater replaces the file only after validation. Failed refreshes leave the previous dashboard available with its displayed dates. The Pages workflow publishes only the static dashboard files and validated snapshot.

## Compare pegs

In Peg monitor select two symbols to see their mean absolute distance from $1 and the number of days both reached your limit. Calculations exclude dates missing either quote. The difference chart uses the first quote minus the second in basis points relative to $1. The separate pair CSV preserves missing days as empty fields. These are daily reference prices, independent of execution fees or available liquidity.
