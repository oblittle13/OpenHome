from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path("", include("openhome.apps.logging.urls")),
    path("admin/", admin.site.urls),
    path("api/auth/", include("openhome.apps.accounts.urls")),
    path("api/households/", include("openhome.apps.households.urls")),
    path("api/tasks/", include("openhome.apps.tasks.urls")),
    path("api/calendar/", include("openhome.apps.calendar.urls")),
    path("api/budget/", include("openhome.apps.budget.urls")),
    path("api/receipts/", include("openhome.apps.receipts.urls")),
    path("api/notifications/", include("openhome.apps.notifications.urls")),
    path("api/comments/", include("openhome.apps.comments.urls")),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="swagger-ui"),
]