"""Build a deterministic, validated snapshot from public daily observations."""
import argparse
from datetime import datetime, timedelta, timezone, date
import json
from math import isfinite
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent


def get(url):
    return json.loads(subprocess.check_output([
        "curl", "-q", "-fsSL", "--retry", "3", "--max-time", "35", url
    ]))


def day(timestamp):
    return datetime.fromtimestamp(int(timestamp), timezone.utc).date()


COINS = {
    "USDT": (1,"tether"), "USDC": (2,"usd-coin"), "USDe": (146,"ethena-usde"),
    "USDS": (209,"usds"), "DAI": (5,"dai"), "RLUSD": (250,"ripple-usd"),
    "USDG": (286,"global-dollar"), "PYUSD": (120,"paypal-usd"), "USD1": (262,"usd1-wlfi"),
    "USDD": (14,"usdd"), "USDf": (246,"falcon-finance"), "TUSD": (7,"true-usd"),
}


def indexed(records, start, end):
    rows = {}
    for r in records:
        d = day(r["date"])
        if start <= d <= end:
            if d in rows:
                raise ValueError(f"Duplicate observation on {d}")
            rows[d] = r
    return rows


def positive(value):
    return isinstance(value, (float,int)) and isfinite(value) and value>0


def load_coins(dates):
    base = "https://stablecoins.llama.fi/"
    quotes = indexed(get(base+"stablecoinprices"), dates[0], dates[-1])
    result = {}
    for symbol,(key,slug) in COINS.items():
        raw = get(base+"stablecoin/"+str(key))
        if raw["symbol"] != symbol or raw["gecko_id"] != slug or raw["pegType"] != "peggedUSD":
            raise ValueError(f"Unexpected identity for {symbol}")
        supply = indexed(raw["tokens"],dates[0],dates[-1])
        prices, values = [], []
        for d in dates:
            p = quotes.get(d,{}).get("prices",{}).get(slug)
            units = supply.get(d,{}).get("circulating",{}).get("peggedUSD")
            if d == dates[-1] and (not positive(p) or not positive(units)):
                raise ValueError(f"Missing {symbol} observation on {d}")
            prices.append(round(p,8) if positive(p) else None)
            values.append(round(units) if positive(units) else None)
        if prices.count(None)>10 or values.count(None)>96:
            raise ValueError(f"Insufficient coverage for {symbol}")
        networks = {}
        for chain in SERIES:
            records = raw["chainBalances"].get(chain,{}).get("tokens",[])
            point = indexed(records,dates[-1],dates[-1]).get(dates[-1],{})
            balance = point.get("circulating",{}).get("peggedUSD")
            if positive(balance):
                networks[chain] = round(balance)
        result[symbol] = dict(prices=prices,units=values,networks=networks)
    return result


def build(end):
    dates = [end - timedelta(days=i) for i in range(365, -1, -1)]
    output = {}
    for name in [*SERIES, "all"]:
        observations = fetch(name, dates[0], end)
        values = []
        for d in dates:
            value = observations.get(d)
            if value is None or not isfinite(value) or value <= 0:
                raise ValueError(f"Missing or invalid {name} observation for {d}")
            values.append(value)
        output[name] = transform(values)
    market = output.pop("all")
    return {"dates": list(map(str, dates)), "series": output,
            "market": market, "coins": load_coins(dates)}


def write_offline(snapshot):
    """Allow file:// use without fetching local JSON through a browser request."""
    dest = ROOT / "offline.js"
    temp = dest.with_suffix(".tmp")
    temp.write_text("window.footprintSnapshot=" + snapshot.strip() + ";\n")
    temp.replace(dest)


def main():
    today = datetime.now(timezone.utc).date()
    parser = argparse.ArgumentParser()
    parser.add_argument("--end", type=date.fromisoformat, default=today - timedelta(days=1))
    end = parser.parse_args().end
    if end >= today:
        parser.error("Choose a completed UTC day")
    data = build(end)
    dest = ROOT / "snapshot.json"
    temp = dest.with_suffix(".tmp")
    temp.write_text(json.dumps(data, separators=(",",":"), allow_nan=False) + "\n")
    temp.replace(dest)
    write_offline(dest.read_text())
    print("Updated through", end)


SERIES = ["Ethereum", "Tron", "Solana", "Base", "Arbitrum"]


def fetch(name, start, end):
    result = {}
    for point in get(f"https://stablecoins.llama.fi/stablecoincharts/{name}"):
        d = day(point["date"])
        if start <= d <= end:
            if d in result:
                raise ValueError(f"Duplicate observation for {name} on {d}")
            result[d] = point["totalCirculatingUSD"]["peggedUSD"]
    return result


def transform(values):
    return [round(v) for v in values]


if __name__ == "__main__":
    main()
