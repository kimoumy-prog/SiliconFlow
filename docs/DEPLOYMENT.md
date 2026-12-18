# Hosting SiliconFlow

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
