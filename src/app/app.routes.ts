import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'login',
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/authentication/login/login.component').then(
        (m) => m.LoginComponent
      ),
  },
  {
    path: 'admin-preview',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () =>
      import('./layout/admin-layout/admin-layout.component').then(
        (m) => m.AdminLayoutComponent
      ),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/dashboard/dashboard-overview.component').then(
            (m) => m.DashboardOverviewComponent
          ),
      },
      {
        path: 'nearfix/bookings',
        loadComponent: () =>
          import(
            './features/nearfix/bookings/service-booking-detail.component'
          ).then((m) => m.ServiceBookingDetailComponent),
      },
      {
        path: 'nearfix/providers',
        loadComponent: () =>
          import(
            './features/nearfix/providers/service-providers.component'
          ).then((m) => m.ServiceProvidersComponent),
      },
      {
        path: 'nearfix/categories',
        loadComponent: () =>
          import(
            './features/nearfix/service-categories/service-categories.component'
          ).then((m) => m.ServiceCategoriesComponent),
      },
      {
        path: 'nearfix/payments',
        loadComponent: () =>
          import('./features/nearfix/payments/payments.component').then(
            (m) => m.PaymentsComponent
          ),
      },
      {
        path: 'administration/ratings-reviews',
        loadComponent: () =>
          import(
            './features/administration/ratings-reviews/ratings-reviews.component'
          ).then((m) => m.RatingsReviewsComponent),
      },
      {
        path: 'administration/users-approvals',
        loadComponent: () =>
          import('./features/aran/users/users-approvals.component').then(
            (m) => m.UsersApprovalsComponent
          ),
      },
      {
        path: 'administration/complaints-disputes',
        loadComponent: () =>
          import(
            './features/nearfix/complaints/complaints-disputes.component'
          ).then((m) => m.ComplaintsDisputesComponent),
      },
      {
        path: 'administration/reports-analytics',
        loadComponent: () =>
          import(
            './features/reports/reports-analytics.component'
          ).then((m) => m.ReportsAnalyticsComponent),
      },
      {
        path: 'administration/notifications',
        loadComponent: () =>
          import(
            './features/aran/notifications/notifications.component'
          ).then((m) => m.NotificationsComponent),
      },
      {
        path: 'administration/settings-audit-logs',
        loadComponent: () =>
          import(
            './features/aran/settings/settings-audit-logs.component'
          ).then((m) => m.SettingsAuditLogsComponent),
      },
      {
        path: 'rescuelink/sos-monitoring',
        loadComponent: () =>
          import(
            './features/rescuelink/sos-management/sos-monitoring.component'
          ).then((m) => m.SosMonitoringComponent),
      },
      {
        path: 'rescuelink/relief-requests',
        loadComponent: () =>
          import(
            './features/rescuelink/relief/relief-requests.component'
          ).then((m) => m.ReliefRequestsComponent),
      },
      {
        path: 'rescuelink/disaster-alerts',
        loadComponent: () =>
          import(
            './features/rescuelink/disaster-information/disaster-alerts.component'
          ).then((m) => m.DisasterAlertsComponent),
      },
      {
        path: 'rescuelink/donors',
        loadComponent: () =>
          import(
            './features/rescuelink/donations/donors-volunteers.component'
          ).then((m) => m.DonorsVolunteersComponent),
      },
      {
        path: 'rescuelink/donors-volunteers',
        redirectTo: 'rescuelink/donors',
        pathMatch: 'full',
      },
      {
        path: 'rescuelink/volunteers',
        loadComponent: () =>
          import(
            './features/rescuelink/volunteers/volunteers.component'
          ).then((m) => m.VolunteersComponent),
      },
      {
        path: 'rescuelink/shelters-inventory',
        loadComponent: () =>
          import(
            './features/rescuelink/shelters/shelters-inventory.component'
          ).then((m) => m.SheltersInventoryComponent),
      },
      {
        path: '**',
        redirectTo: '',
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
