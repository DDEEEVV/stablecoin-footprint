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


def build(end):
    dates = [end - timedelta(days=i) for i in range(365, -1, -1)]
    output = {}
    for name in SERIES:
        observations = fetch(name, dates[0], end)
        values = []
        for d in dates:
            value = observations.get(d)
            if value is None or not isfinite(value) or value <= 0:
                raise ValueError(f"Missing or invalid {name} observation for {d}")
            values.append(value)
        output[name] = transform(values)
    return {"dates": list(map(str, dates)), "series": output}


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
    temp.write_text(json.dumps(data, indent=1, allow_nan=False) + "\n")
    temp.replace(dest)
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
