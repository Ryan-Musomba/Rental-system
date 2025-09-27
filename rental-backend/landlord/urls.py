from django.urls import path
from .views import (
    PropertyListCreateView, PropertyDeleteView, TenantListCreateView,
    PaymentListView, FinancialReportView, AnalyticsView,
    TenantPropertyView, TenantPaymentHistoryView, TenantRentDueView,
    PropertyTenantsView, TenantRemoveView, TenantChangePropertyView
)

urlpatterns = [
    path('properties/', PropertyListCreateView.as_view(), name='property-list-create'),
    path('properties/<int:property_id>/delete/', PropertyDeleteView.as_view(), name='property-delete'),
    path('properties/<int:property_id>/tenants/', PropertyTenantsView.as_view(), name='property-tenants'),
    path('tenants/', TenantListCreateView.as_view(), name='tenant-list-create'),
    path('tenants/<int:tenant_id>/remove/', TenantRemoveView.as_view(), name='tenant-remove'),
    path('tenants/<int:tenant_id>/change-property/', TenantChangePropertyView.as_view(), name='tenant-change-property'),
    path('payments/', PaymentListView.as_view(), name='payment-list'),
    path('financial-report/', FinancialReportView.as_view(), name='financial-report'),
    path('analytics/', AnalyticsView.as_view(), name='analytics'),
    path('tenant/property/', TenantPropertyView.as_view(), name='tenant-property'),
    path('tenant/payments/', TenantPaymentHistoryView.as_view(), name='tenant-payment-history'),
    path('tenant/rent-due/', TenantRentDueView.as_view(), name='tenant-rent-due'),
]