import sys
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT_DIR / "backend"
FRONTEND_DIR = ROOT_DIR / "frontend"

for _path in (str(ROOT_DIR), str(BACKEND_DIR)):
    if _path not in sys.path:
        sys.path.insert(0, _path)

try:
    from backend.app.db import USE_POSTGRES, init_database
    from backend.app.routers import auth, inquiries, products
except ModuleNotFoundError:
    from app.db import USE_POSTGRES, init_database
    from app.routers import auth, inquiries, products


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_database()
    yield


app = FastAPI(
    title="Aero 產品平台 API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products.router)
app.include_router(inquiries.router)
app.include_router(auth.router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "database_mode": "postgresql" if USE_POSTGRES else "memory_fallback",
    }


if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")