"""Tiny job feed for freshers. Read data/jobs.json, clean it, and filter it."""
import json
import re
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

CITY_ALIASES = {"bangalore": "Bengaluru", "gurgaon": "Gurugram", "delhi": "New Delhi", "navi mumbai": "Mumbai"}
DEFAULT_DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "jobs.json"


def load(path=None):
    target = Path(path) if path is not None else DEFAULT_DATA_PATH
    with open(target, encoding="utf-8") as f:
        return json.load(f)


def normalize_city(city):
    c = (city or "").strip()
    return CITY_ALIASES.get(c.lower(), c.title())


def min_years(experience):
    """Smallest number of years a post accepts. 'Fresher'/'Internship' = 0."""
    e = (experience or "").lower()
    if "fresher" in e or "intern" in e:
        return 0
    nums = re.findall(r"\d+", e)
    return min(int(n) for n in nums) if nums else None


def is_fresher(job):
    """A post is for freshers if it accepts 0 or 1 years."""
    y = min_years(job.get("experience"))
    return y is not None and y <= 1


def _strip_tracking_params(url):
    if not url:
        return ""
    parts = urlsplit(url)
    clean_query = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True) if not k.lower().startswith("utm_")]
    return urlunsplit((parts.scheme.lower(), parts.netloc.lower(), parts.path, urlencode(clean_query), ""))


def dedupe(jobs):
    """Remove the same post listed twice (case-insensitive company + title + city, or URL sans tracking params)."""
    seen_keys, seen_urls, out = set(), set(), []
    for j in jobs:
        k = (
            (j.get("company") or "").strip().lower(),
            (j.get("title") or "").strip().lower(),
            normalize_city(j.get("city", "")).lower(),
        )
        clean_url = _strip_tracking_params(j.get("url", ""))
        if k in seen_keys or (clean_url and clean_url in seen_urls):
            continue
        seen_keys.add(k)
        if clean_url:
            seen_urls.add(clean_url)
        out.append(j)
    return out


def fresher_feed(jobs):
    return [dict(j, city=normalize_city(j["city"])) for j in dedupe(jobs) if is_fresher(j)]


def search(jobs, city=None, role_contains=None, fresher_only=True):
    """Filter deduped jobs by fresher eligibility, normalized city, and role substring, sorted newest first."""
    base = fresher_feed(jobs) if fresher_only else [dict(j, city=normalize_city(j["city"])) for j in dedupe(jobs)]

    target_city = normalize_city(city).lower() if city and city.strip() else None
    needle = role_contains.strip().lower() if role_contains and role_contains.strip() else None

    results = []
    for job in base:
        if target_city and job["city"].lower() != target_city:
            continue
        if needle and needle not in (job.get("title") or "").lower():
            continue
        results.append(job)

    results.sort(key=lambda j: j.get("posted_on", ""), reverse=True)
    return results


if __name__ == "__main__":
    jobs = load()
    result = fresher_feed(jobs)

    for job in result:
        print(job)