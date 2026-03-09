#!/usr/bin/env python3
"""Analyze whether NBA shot-location sequences resemble Brownian motion.

This script pulls shot chart locations for a player across one or more seasons
(using the public NBA Stats API via ``nba_api``), then evaluates whether the
mean squared displacement (MSD) grows approximately linearly with lag.
"""

from __future__ import annotations

import argparse
import sys
import time
from dataclasses import dataclass
from typing import Iterable



@dataclass
class BrownianResult:
    n_points: int
    slope: float
    intercept: float
    r2: float
    lag_table: "pd.DataFrame"


def require_deps():
    try:
        import numpy as np
        import pandas as pd
        from nba_api.stats.endpoints import commonplayerinfo, shotchartdetail
        from nba_api.stats.static import players
    except Exception as exc:  # pragma: no cover
        raise SystemExit(
            "Missing dependencies. Install with: pip install nba_api pandas numpy"
        ) from exc

    return np, pd, commonplayerinfo, shotchartdetail, players


def season_strings(start_year: int, end_year: int) -> list[str]:
    """Build NBA season labels like 2018-19 from start/end year inclusive."""
    if end_year < start_year:
        raise ValueError("end year must be >= start year")
    return [f"{y}-{str((y + 1) % 100).zfill(2)}" for y in range(start_year, end_year + 1)]


def resolve_player_id(player_name: str, players_mod) -> int:
    hits = players_mod.find_players_by_full_name(player_name)
    if not hits:
        raise ValueError(f"No player found matching '{player_name}'")
    # Prefer active player when ambiguous.
    hits = sorted(hits, key=lambda p: (not p.get("is_active", False), p["full_name"]))
    return int(hits[0]["id"])


def fetch_player_team_id(player_id: int, commonplayerinfo_mod) -> int:
    info = commonplayerinfo_mod.CommonPlayerInfo(player_id=player_id, timeout=30).get_data_frames()[0]
    team_id = int(info.iloc[0]["TEAM_ID"])
    return team_id


def fetch_shot_locations(player_id: int, team_id: int, seasons: Iterable[str], shotchartdetail_mod, pd_mod, pause_s: float = 0.7):
    frames: list[pd_mod.DataFrame] = []
    for season in seasons:
        df = shotchartdetail_mod.ShotChartDetail(
            team_id=team_id,
            player_id=player_id,
            context_measure_simple="FGA",
            season_nullable=season,
            season_type_all_star="Regular Season",
            timeout=60,
        ).get_data_frames()[0]

        if df.empty:
            continue

        needed = ["GAME_DATE", "GAME_ID", "GAME_EVENT_ID", "LOC_X", "LOC_Y", "SHOT_MADE_FLAG"]
        cur = df[needed].copy()
        cur["SEASON"] = season
        frames.append(cur)
        time.sleep(pause_s)

    if not frames:
        raise ValueError("No shot-location data returned for requested seasons")

    shots = pd_mod.concat(frames, ignore_index=True)
    shots["GAME_DATE"] = pd_mod.to_datetime(shots["GAME_DATE"])
    shots = shots.sort_values(["GAME_DATE", "GAME_ID", "GAME_EVENT_ID"]).reset_index(drop=True)
    return shots


def compute_msd(points_xy, np_mod, pd_mod, max_lag: int = 50) -> BrownianResult:
    n = len(points_xy)
    if n < 10:
        raise ValueError("Need at least 10 points for MSD analysis")

    max_lag = max(2, min(max_lag, n // 4))
    lags = np_mod.arange(1, max_lag + 1)
    msd = []
    for lag in lags:
        diffs = points_xy[lag:] - points_xy[:-lag]
        sq_disp = np_mod.sum(diffs**2, axis=1)
        msd.append(float(np_mod.mean(sq_disp)))

    msd_arr = np_mod.array(msd)
    slope, intercept = np_mod.polyfit(lags.astype(float), msd_arr, 1)
    pred = slope * lags + intercept
    ss_res = float(np_mod.sum((msd_arr - pred) ** 2))
    ss_tot = float(np_mod.sum((msd_arr - np_mod.mean(msd_arr)) ** 2))
    r2 = 1.0 - (ss_res / ss_tot) if ss_tot > 0 else 0.0

    lag_table = pd_mod.DataFrame({"lag": lags, "msd": msd_arr, "pred_linear": pred})
    return BrownianResult(n_points=n, slope=float(slope), intercept=float(intercept), r2=r2, lag_table=lag_table)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("player", help="Player full name, e.g., 'Stephen Curry'")
    p.add_argument("--start-year", type=int, required=True, help="First season start year, e.g., 2015 for 2015-16")
    p.add_argument("--end-year", type=int, required=True, help="Last season start year, e.g., 2023 for 2023-24")
    p.add_argument("--max-lag", type=int, default=60, help="Maximum lag for MSD computation")
    p.add_argument("--out-csv", default="msd_output.csv", help="Output CSV for lag/MSD table")
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)

    np, pd, commonplayerinfo, shotchartdetail, players = require_deps()

    seasons = season_strings(args.start_year, args.end_year)
    player_id = resolve_player_id(args.player, players)
    team_id = fetch_player_team_id(player_id, commonplayerinfo)
    shots = fetch_shot_locations(player_id, team_id, seasons, shotchartdetail, pd)

    points = shots[["LOC_X", "LOC_Y"]].to_numpy(dtype=float)
    result = compute_msd(points, np, pd, max_lag=args.max_lag)
    result.lag_table.to_csv(args.out_csv, index=False)

    print(f"Player: {args.player} (id={player_id})")
    print(f"Seasons: {seasons[0]} to {seasons[-1]}")
    print(f"Shot events analyzed: {result.n_points}")
    print("Linear MSD fit (msd = slope*lag + intercept)")
    print(f"slope={result.slope:.3f}, intercept={result.intercept:.3f}, R^2={result.r2:.4f}")
    print(f"Saved lag table to: {args.out_csv}")
    print("Interpretation hint: higher R^2 for linear MSD suggests Brownian-like scaling in event-index time.")
    print("Caution: shot-event locations are sparse tactical decisions, not continuous player-tracking trajectories.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
