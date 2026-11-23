import { isDevMode } from '@angular/core';
import { CanMatchFn, Routes } from '@angular/router';
import { LoginComponent } from './features/authentication/login/login.component';
import { AdminLayoutComponent } from './layout/admin-layout/admin-layout.component';
import { DashboardOverviewComponent } from './features/dashboard/dashboard-overview.component';
import { ServiceBookingDetailComponent } from './features/nearfix/bookings/service-booking-detail.component';
import { ServiceProvidersComponent } from './features/nearfix/providers/service-providers.component';
import { ServiceCategoriesComponent } from './features/nearfix/service-categories/service-categories.component';
import { PaymentsComponent } from './features/nearfix/payments/payments.component';
import { RatingsReviewsComponent } from './features/administration/ratings-reviews/ratings-reviews.component';
import { NotificationsComponent } from './features/aran/notifications/notifications.component';
import { UsersApprovalsComponent } from './features/aran/users/users-approvals.component';
import { ComplaintsDisputesComponent } from './features/nearfix/complaints/complaints-disputes.component';
import { ReportsAnalyticsComponent } from './features/reports/reports-analytics.component';
import { SettingsAuditLogsComponent } from './features/aran/settings/settings-audit-logs.component';
import { SosMonitoringComponent } from './features/rescuelink/sos-management/sos-monitoring.component';
import { ReliefRequestsComponent } from './features/rescuelink/relief/relief-requests.component';
import { DisasterAlertsComponent } from './features/rescuelink/disaster-information/disaster-alerts.component';
import { DonorsVolunteersComponent } from './features/rescuelink/donations/donors-volunteers.component';
import { SheltersInventoryComponent } from './features/rescuelink/shelters/shelters-inventory.component';

export const devModeCanMatch: CanMatchFn = () => isDevMode();

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'login',
  },
  {
    path: 'login',
    component: LoginComponent,
  },
  {
    path: 'admin-preview',
    canMatch: [devModeCanMatch],
    component: AdminLayoutComponent,
    children: [
      {
        path: '',
        component: DashboardOverviewComponent,
      },
      {
        path: 'nearfix/bookings',
        component: ServiceBookingDetailComponent,
      },
      {
        path: 'nearfix/providers',
        component: ServiceProvidersComponent,
      },
      {
        path: 'nearfix/categories',
        component: ServiceCategoriesComponent,
      },
      {
        path: 'nearfix/payments',
        component: PaymentsComponent,
      },
      {
        path: 'administration/ratings-reviews',
        component: RatingsReviewsComponent,
      },
      {
        path: 'administration/users-approvals',
        component: UsersApprovalsComponent,
      },
      {
        path: 'administration/complaints-disputes',
        component: ComplaintsDisputesComponent,
      },
      {
        path: 'administration/reports-analytics',
        component: ReportsAnalyticsComponent,
      },
      {
        path: 'administration/notifications',
        component: NotificationsComponent,
      },
      {
        path: 'administration/settings-audit-logs',
        component: SettingsAuditLogsComponent,
      },
      {
        path: 'rescuelink/sos-monitoring',
        component: SosMonitoringComponent,
      },
      {
        path: 'rescuelink/relief-requests',
        component: ReliefRequestsComponent,
      },
      {
        path: 'rescuelink/disaster-alerts',
        component: DisasterAlertsComponent,
      },
      {
        path: 'rescuelink/donors-volunteers',
        component: DonorsVolunteersComponent,
      },
      {
        path: 'rescuelink/shelters-inventory',
        component: SheltersInventoryComponent,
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
