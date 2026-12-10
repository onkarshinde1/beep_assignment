import json
import threading
import urllib.error
import urllib.request

from jobfeed.feed import search
from jobfeed.server import create_server

SAMPLE_JOBS = [
    {
        "id": "J1",
        "title": "Data Analyst",
        "company": "Acme Labs",
        "city": "pune",
        "experience": "0-2 yrs",
        "posted_on": "2026-11-10",
        "url": "https://jobs.example.com/1",
    },
    {
        "id": "J2",
        "title": "Senior Data Analyst",
        "company": "Beta Corp",
        "city": "Pune",
        "experience": "5+ years",
        "posted_on": "2026-11-25",
        "url": "https://jobs.example.com/2",
    },
    {
        "id": "J3",
        "title": "Backend Intern",
        "company": "Quanta AI",
        "city": "bangalore",
        "experience": "Internship",
        "posted_on": "2026-11-20",
        "url": "https://jobs.example.com/3",
    },
    {
        "id": "J4",
        "title": "Frontend Developer",
        "company": "Quanta AI",
        "city": "Bengaluru",
        "experience": "1-3 years",
        "posted_on": "2026-11-28",
        "url": "https://jobs.example.com/4",
    },
]


def test_search_filters_city_role_and_sorts_newest_first():
    all_fresher = search(SAMPLE_JOBS)
    assert [j["id"] for j in all_fresher] == ["J4", "J3", "J1"]

    blr = search(SAMPLE_JOBS, city="bangalore")
    assert [j["id"] for j in blr] == ["J4", "J3"]
    assert all(j["city"] == "Bengaluru" for j in blr)

    pune_analyst = search(SAMPLE_JOBS, city="PUNE", role_contains="analyst")
    assert [j["id"] for j in pune_analyst] == ["J1"]


def test_search_fresher_only_false_includes_senior_roles():
    pune_all = search(SAMPLE_JOBS, city="Pune", role_contains="analyst", fresher_only=False)
    assert [j["id"] for j in pune_all] == ["J2", "J1"]


def test_http_endpoints_jobs_and_api_jobs():
    server = create_server(host="127.0.0.1", port=0, jobs=SAMPLE_JOBS)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/jobs?city=Pune&q=analyst") as resp:
            assert resp.status == 200
            data = json.loads(resp.read().decode("utf-8"))
            assert [j["id"] for j in data] == ["J1"]

        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/jobs?city=bangalore") as resp:
            assert resp.status == 200
            data = json.loads(resp.read().decode("utf-8"))
            assert [j["id"] for j in data] == ["J4", "J3"]

        with urllib.request.urlopen(f"http://127.0.0.1:{port}/jobs?city=Pune&fresher_only=false") as resp:
            assert resp.status == 200
            data = json.loads(resp.read().decode("utf-8"))
            assert [j["id"] for j in data] == ["J2", "J1"]

        try:
            urllib.request.urlopen(f"http://127.0.0.1:{port}/unknown")
            assert False, "Expected 404 for unknown path"
        except urllib.error.HTTPError as exc:
            assert exc.code == 404
    finally:
        server.shutdown()
        server.server_close()
