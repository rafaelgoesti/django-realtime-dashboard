import pytest
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db


def test_metrics_are_available_only_to_staff_users(
    django_user_model, django_assert_num_queries
):
    staff = django_user_model.objects.create_user(
        username="admin", password="safe-password", is_staff=True
    )
    django_user_model.objects.create_user(username="member", password="safe-password")

    client = APIClient()
    assert client.get("/api/dashboard/metrics/").status_code == 403

    member = django_user_model.objects.get(username="member")
    client.force_authenticate(member)
    assert client.get("/api/dashboard/metrics/").status_code == 403

    client.force_authenticate(staff)
    with django_assert_num_queries(1):
        response = client.get("/api/dashboard/metrics/")
    assert response.status_code == 200
    assert response.json() == {"total_users": 2, "active_users": 2}
