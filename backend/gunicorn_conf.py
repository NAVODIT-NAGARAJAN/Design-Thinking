import multiprocessing
import os

# Render sets PORT, default to 8000 for local testing
port = os.getenv("PORT", "8000")
bind = f"0.0.0.0:{port}"

# Workers: Recommended to be (2 x $num_cores) + 1
cores = multiprocessing.cpu_count()
workers = int(os.getenv("WEB_CONCURRENCY", cores * 2 + 1))

# Framework
worker_class = "uvicorn.workers.UvicornWorker"

# Logging
loglevel = os.getenv("LOG_LEVEL", "info")
accesslog = "-"
errorlog = "-"

# Keepalive for proxies/load balancers (Render/AWS ALB)
keepalive = 65

# Timeout (longer for AI/prediction endpoints)
timeout = int(os.getenv("TIMEOUT", "120"))
