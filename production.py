"""Same-origin web distribution. Run one worker per instance."""
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles

from api import app as engine

app = FastAPI(openapi_url=None)
app.include_router(engine.router)
# Keep only the application routes when importing the API.
app.mount("/", StaticFiles(directory=Path(__file__).parent / "frontend/dist", html=True))


@app.middleware("http")
async def guard(request: Request, call_next):
    if request.method == "POST":
        length = request.headers.get("content-length", "")
        if request.headers.get("transfer-encoding") or not length.isdecimal() or len(length) > 4 or int(length) > 4096:
            return PlainTextResponse("Provide a JSON body up to 4096 bytes.", 413)
        if request.headers.get("content-type", "").split(";")[0].strip() != "application/json":
            return PlainTextResponse("Expected application/json.", 415)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response
