"""Same-origin web distribution. Run one worker per instance."""
import asyncio
from collections import deque
from pathlib import Path
from time import monotonic

from fastapi import FastAPI, Request
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles

from api import Settings, app as engine
from pydantic import ValidationError

app = FastAPI(openapi_url=None)
app.include_router(engine.router)
app.mount("/", StaticFiles(directory=Path(__file__).parent / "frontend/dist", html=True))

# One event loop per container. The global quota also bounds rotating clients.
recent = deque()
busy = asyncio.Lock()
MAX_WORK = 12000


@app.middleware("http")
async def guard(request: Request, call_next):
    if request.method == "POST":
        now = monotonic()
        while recent and now - recent[0] >= 60:
            recent.popleft()
        if len(recent) >= 12:
            return PlainTextResponse("Request limit reached.", 429, headers={"Retry-After": "60"})
        recent.append(now)
        length = request.headers.get("content-length", "")
        if request.headers.get("transfer-encoding") or not length.isascii() or not length.isdecimal() or len(length) > 4 or int(length) > 4096:
            return PlainTextResponse("Provide a JSON body up to 4096 bytes.", 413)
        if request.headers.get("content-type", "").split(";")[0].strip() != "application/json":
            return PlainTextResponse("Expected application/json.", 415)
        try:
            body = await asyncio.wait_for(request.body(), timeout=5)
            if len(body) != int(length):
                return PlainTextResponse("Invalid body length.", 400)
            params = Settings.model_validate_json(body)
        except TimeoutError:
            return PlainTextResponse("Request timed out.", 408)
        except ValidationError:
            return PlainTextResponse("Invalid simulation settings.", 422)
        if params.days * params.demand * params.replications > MAX_WORK:
            return PlainTextResponse("Reduce days × demand × replications to 12000 or less.", 422)
        if busy.locked():
            return PlainTextResponse("Study in progress.", 429, headers={"Retry-After": "5"})
        async with busy:
            response = await call_next(request)
    else:
        response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response
