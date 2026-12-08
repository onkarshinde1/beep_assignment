from http.server import BaseHTTPRequestHandler
from jobfeed.server import make_handler
from jobfeed.feed import load

# Load jobs once when the function instance starts
jobs = load()
_BaseHandler = make_handler(lambda: jobs)

# Vercel Python function handler
class handler(_BaseHandler, BaseHTTPRequestHandler):
    pass