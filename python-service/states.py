"""US state registry - must stay in sync with src/lib/usStates.ts.

Includes climate/economic archetype coefficients used to generate
plausible synthetic baselines per state (hotter/colder, higher/lower
inflation baseline, etc.). These are NOT used for prediction, only
for making the demo-mode dataset feel realistic.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class UsState:
    name: str
    code: str
    fips: str
    region: str
    temp_baseline_c: float
    electricity_baseline: float
    inflation_baseline: float
    unemployment_baseline: float


STATES: list[UsState] = [
    UsState("Alabama", "AL", "01", "South", 18.6, 14.1, 3.1, 3.0),
    UsState("Alaska", "AK", "02", "West", -2.8, 22.8, 3.5, 4.6),
    UsState("Arizona", "AZ", "04", "West", 17.2, 13.5, 3.4, 3.8),
    UsState("Arkansas", "AR", "05", "South", 16.3, 11.8, 3.2, 3.4),
    UsState("California", "CA", "06", "West", 15.2, 24.2, 3.6, 4.8),
    UsState("Colorado", "CO", "08", "West", 7.8, 13.9, 3.3, 3.5),
    UsState("Connecticut", "CT", "09", "Northeast", 9.4, 22.1, 3.1, 4.1),
    UsState("Delaware", "DE", "10", "South", 13.1, 13.2, 3.2, 3.8),
    UsState("Florida", "FL", "12", "South", 22.8, 14.9, 3.5, 3.1),
    UsState("Georgia", "GA", "13", "South", 18.0, 12.4, 3.3, 3.4),
    UsState("Hawaii", "HI", "15", "West", 23.5, 42.4, 4.0, 3.0),
    UsState("Idaho", "ID", "16", "West", 6.9, 10.5, 3.0, 3.2),
    UsState("Illinois", "IL", "17", "Midwest", 11.0, 13.1, 3.4, 4.5),
    UsState("Indiana", "IN", "18", "Midwest", 10.9, 13.5, 3.3, 3.4),
    UsState("Iowa", "IA", "19", "Midwest", 8.7, 12.6, 3.1, 2.9),
    UsState("Kansas", "KS", "20", "Midwest", 12.8, 13.1, 3.2, 3.0),
    UsState("Kentucky", "KY", "21", "South", 13.0, 11.1, 3.2, 3.9),
    UsState("Louisiana", "LA", "22", "South", 19.8, 11.3, 3.4, 3.8),
    UsState("Maine", "ME", "23", "Northeast", 5.8, 17.8, 3.3, 3.2),
    UsState("Maryland", "MD", "24", "South", 12.3, 14.3, 3.2, 3.0),
    UsState("Massachusetts", "MA", "25", "Northeast", 9.0, 22.9, 3.1, 3.5),
    UsState("Michigan", "MI", "26", "Midwest", 7.4, 16.4, 3.4, 4.1),
    UsState("Minnesota", "MN", "27", "Midwest", 5.9, 13.6, 3.1, 3.0),
    UsState("Mississippi", "MS", "28", "South", 18.1, 12.3, 3.2, 3.7),
    UsState("Missouri", "MO", "29", "Midwest", 12.8, 11.0, 3.2, 3.4),
    UsState("Montana", "MT", "30", "West", 5.4, 11.0, 3.1, 3.3),
    UsState("Nebraska", "NE", "31", "Midwest", 9.4, 10.4, 3.0, 2.7),
    UsState("Nevada", "NV", "32", "West", 11.4, 11.5, 3.7, 5.0),
    UsState("New Hampshire", "NH", "33", "Northeast", 7.1, 20.2, 3.0, 2.6),
    UsState("New Jersey", "NJ", "34", "Northeast", 11.7, 16.6, 3.3, 4.3),
    UsState("New Mexico", "NM", "35", "West", 12.1, 13.3, 3.4, 4.0),
    UsState("New York", "NY", "36", "Northeast", 8.5, 21.7, 3.3, 4.2),
    UsState("North Carolina", "NC", "37", "South", 15.2, 11.5, 3.2, 3.5),
    UsState("North Dakota", "ND", "38", "Midwest", 5.0, 10.7, 3.0, 2.5),
    UsState("Ohio", "OH", "39", "Midwest", 10.6, 12.8, 3.3, 3.9),
    UsState("Oklahoma", "OK", "40", "South", 15.5, 11.0, 3.2, 3.3),
    UsState("Oregon", "OR", "41", "West", 9.4, 11.4, 3.4, 4.2),
    UsState("Pennsylvania", "PA", "42", "Northeast", 9.7, 15.2, 3.3, 4.0),
    UsState("Rhode Island", "RI", "44", "Northeast", 10.2, 22.7, 3.1, 3.8),
    UsState("South Carolina", "SC", "45", "South", 16.9, 12.9, 3.3, 3.4),
    UsState("South Dakota", "SD", "46", "Midwest", 7.3, 11.6, 3.0, 2.7),
    UsState("Tennessee", "TN", "47", "South", 14.5, 10.9, 3.2, 3.4),
    UsState("Texas", "TX", "48", "South", 18.9, 12.3, 3.4, 4.0),
    UsState("Utah", "UT", "49", "West", 9.3, 10.6, 3.2, 3.0),
    UsState("Vermont", "VT", "50", "Northeast", 6.1, 19.3, 3.0, 2.4),
    UsState("Virginia", "VA", "51", "South", 13.0, 12.3, 3.2, 3.2),
    UsState("Washington", "WA", "53", "West", 9.8, 10.0, 3.4, 4.6),
    UsState("West Virginia", "WV", "54", "South", 11.1, 12.0, 3.2, 4.1),
    UsState("Wisconsin", "WI", "55", "Midwest", 6.5, 14.1, 3.1, 3.1),
    UsState("Wyoming", "WY", "56", "West", 5.2, 11.2, 3.1, 3.6),
    UsState("District of Columbia", "DC", "11", "South", 13.9, 13.9, 3.3, 5.0),
]

BY_CODE = {s.code: s for s in STATES}
BY_FIPS = {s.fips: s for s in STATES}


def get_state(code: str) -> UsState:
    st = BY_CODE.get(code.upper())
    if not st:
        raise KeyError(f"Unknown state code: {code}")
    return st
