import os
import tempfile

# Configure before the app (and its settings cache) is imported.
_db_dir = tempfile.mkdtemp(prefix="saathi-test-")
os.environ["DATABASE_URL"] = f"sqlite:///{os.path.join(_db_dir, 'test.db')}"
os.environ["APP_ENV"] = "development"
os.environ["EXPOSE_RESET_CODE"] = "true"
os.environ["JWT_SECRET"] = "test-secret-with-at-least-32-characters-123"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def _fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


VALID_USER = {
    "full_name": "Aarav Ravi Deshpande",
    "email": "Aarav.Deshpande@Example.in",
    "mobile": "9876543210",
    "password": "Secure123",
    "state": "Maharashtra",
    "district": "Pune",
    "accept_terms": True,
    "accept_privacy": True,
}


@pytest.fixture()
def registered(client):
    res = client.post("/v1/auth/register", json=VALID_USER)
    assert res.status_code == 201, res.text
    return res.json()
