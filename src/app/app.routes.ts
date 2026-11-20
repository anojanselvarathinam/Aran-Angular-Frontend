import { isDevMode } from '@angular/core';
import { CanMatchFn, Routes } from '@angular/router';
import { LoginComponent } from './features/authentication/login/login.component';
import { AdminLayoutComponent } from './layout/admin-layout/admin-layout.component';
import { DashboardOverviewComponent } from './features/dashboard/dashboard-overview.component';
import { ServiceBookingDetailComponent } from './features/nearfix/bookings/service-booking-detail.component';
import { ServiceProvidersComponent } from './features/nearfix/service-providers/service-providers.component';
import { ServiceCategoriesComponent } from './features/nearfix/service-categories/service-categories.component';
import { PaymentsComponent } from './features/nearfix/payments/payments.component';
import { RatingsReviewsComponent } from './features/administration/ratings-reviews/ratings-reviews.component';
import { UsersApprovalsComponent } from './features/administration/users-approvals/users-approvals.component';
import { SosMonitoringComponent } from './features/rescuelink/sos-monitoring/sos-monitoring.component';
import { ReliefRequestsComponent } from './features/rescuelink/relief-requests/relief-requests.component';
import { DisasterAlertsComponent } from './features/rescuelink/disaster-alerts/disaster-alerts.component';
import { DonorsVolunteersComponent } from './features/rescuelink/donors-volunteers/donors-volunteers.component';
import { SheltersInventoryComponent } from './features/rescuelink/shelters-inventory/shelters-inventory.component';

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
    ],
  },
];
