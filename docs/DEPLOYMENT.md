# Hosting SiliconFlow

## GitHub Pages

The [standalone demo](https://kimoumy-prog.github.io/SiliconFlow/) is published
from main by the Standalone demo workflow. The build uses Node 22 and Python
3.12. With the locked dependencies installed, reproduce it from the repository
root in a separate checkout using the following commands.

```sh
npm --prefix frontend ci
npm --prefix frontend run build -- --mode pages --base /SiliconFlow/
python export_demo.py
```

Serve frontend/dist at /SiliconFlow/. Only the generated bundle and recorded
JSON are published. For the public browser check, run
`node smoke.mjs https://kimoumy-prog.github.io/SiliconFlow/` from frontend
with Microsoft Edge installed. Run the normal frontend build again before
using that checkout for the full production API.

## Full application with a Python backend

Serve React and FastAPI on one origin. The production process serves only the
Vite distribution and API routes. The Streamlit workspace remains local.

```sh
docker build -t siliconflow:2.0.0 .
docker run --rm -p 127.0.0.1:7860:7860 siliconflow:2.0.0
```

Open http://127.0.0.1:7860 and check /api/config. The image runs as UID
10001 and uses PORT (default 7860). Rebuild for configuration changes.
No persistent volume or account token is required by the application.

| Option | Fit for a demonstration | Constraints |
|---|---|---|
| [Render Free](https://render.com/docs/free) | Import render.yaml as a Blueprint after approving publication. Manual deployments use the root Dockerfile. | Idle spin-down, cold starts and limited memory. Benchmark the largest study and replay before sharing. |
| [Hugging Face Docker Spaces](https://huggingface.co/docs/hub/spaces-sdks-docker) | Use a separate Docker Space with SDK docker and app_port 7860 in its README metadata. | Free CPU instances sleep. Check current quotas and repository visibility before copying files. |

Static hosting alone cannot execute the solver. For either demo, enforce
edge rate limits, request timeouts and access control before opening traffic.
The API has no user authentication. See [production limits](../SECURITY.md)
for the single-worker quota. Repeated solves can still exhaust shared capacity.
Use one worker to share the bounded in-process cache. Restrict access to
trusted users until load tests and dependency reviews are complete.
Never expose the Vite development server. Roll back by redeploying a previously
verified commit. Recheck provider pricing and limits before enabling a service.
