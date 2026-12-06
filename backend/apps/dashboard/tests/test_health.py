import pytest
from django.test import Client

pytestmark = pytest.mark.django_db


def test_health_endpoint_checks_database_and_redis(monkeypatch):
    class HealthyRedis:
        def ping(self):
            return True

    monkeypatch.setattr(
        "config.health.redis.Redis.from_url", lambda *args, **kwargs: HealthyRedis()
    )
    response = Client().get("/health/")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "checks": {"database": "ok", "redis": "ok"},
    }
