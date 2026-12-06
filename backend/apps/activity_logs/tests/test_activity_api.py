import pytest
from rest_framework.test import APIClient

from apps.activity_logs.services.activities import record_activity

pytestmark = pytest.mark.django_db


def test_activity_history_is_isolated_per_user(
    django_user_model, django_assert_num_queries
):
    owner = django_user_model.objects.create_user(
        username="owner", password="safe-password"
    )
    other = django_user_model.objects.create_user(
        username="other", password="safe-password"
    )
    record_activity(user=owner, action="login", description="Entrou no sistema")
    record_activity(user=other, action="update", description="Alterou perfil")

    client = APIClient()
    client.force_authenticate(owner)
    with django_assert_num_queries(2):
        response = client.get("/api/dashboard/activity/")

    assert response.status_code == 200
    assert response.json()["count"] == 1
    assert response.json()["results"][0]["description"] == "Entrou no sistema"
