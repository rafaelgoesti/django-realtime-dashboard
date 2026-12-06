from django.contrib.auth import authenticate, login, logout
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from django.views.decorators.http import require_GET
from drf_spectacular.utils import OpenApiResponse, extend_schema, extend_schema_view
from rest_framework.exceptions import NotAuthenticated
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.status import HTTP_204_NO_CONTENT, HTTP_401_UNAUTHORIZED
from rest_framework.views import APIView

from apps.accounts.api.serializers import SessionLoginSerializer, SessionUserSerializer


@require_GET
@ensure_csrf_cookie
def csrf_token(request):
    return JsonResponse({"csrfToken": get_token(request)})


@method_decorator(csrf_protect, name="dispatch")
@extend_schema_view(
    get=extend_schema(responses=SessionUserSerializer),
    post=extend_schema(
        request=SessionLoginSerializer,
        responses={
            200: SessionUserSerializer,
            401: OpenApiResponse(description="Usuário ou senha inválidos."),
        },
    ),
    delete=extend_schema(responses={204: None}),
)
class SessionView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        if not request.user.is_authenticated:
            raise NotAuthenticated
        return Response(SessionUserSerializer(request.user).data)

    def post(self, request):
        username = request.data.get("username", "")
        password = request.data.get("password", "")
        user = authenticate(request, username=username, password=password)
        if user is None:
            return Response(
                {"detail": "Usuário ou senha inválidos."},
                status=HTTP_401_UNAUTHORIZED,
            )

        login(request, user)
        return Response(SessionUserSerializer(user).data)

    def delete(self, request):
        if request.user.is_authenticated:
            logout(request)
        return Response(status=HTTP_204_NO_CONTENT)
