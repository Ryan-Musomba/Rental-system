"""
URL configuration for backend project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from users.views import RegisterView, AddTenantView, LoginView, ForgotPasswordView, ResetPasswordView, UserView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include([
        path('login/', LoginView.as_view(), name='login'),
        path('refresh/', TokenRefreshView.as_view(), name='token_refresh'),
        path('me/', UserView.as_view(), name='user_profile'),
        path('register/', RegisterView.as_view(), name='register'),
        path('add-tenant/', AddTenantView.as_view(), name='add_tenant'),
        path('forgot-password/', ForgotPasswordView.as_view(), name='forgot_password'),
        path('reset-password/', ResetPasswordView.as_view(), name='reset_password'),
    ])),
    path('api/landlord/', include('landlord.urls')),
    path('api/mpesa/', include('mpesa.urls')),
    path('api/messaging/', include('messaging.urls')),
]