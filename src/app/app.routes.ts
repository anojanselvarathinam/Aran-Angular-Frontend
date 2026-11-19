import { isDevMode } from '@angular/core';
import { CanMatchFn, Routes } from '@angular/router';
import { LoginComponent } from './features/authentication/login/login.component';
import { AdminLayoutComponent } from './layout/admin-layout/admin-layout.component';
import { DashboardOverviewComponent } from './features/dashboard/dashboard-overview.component';
import { ServiceBookingDetailComponent } from './features/nearfix/bookings/service-booking-detail.component';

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
    ],
  },
];
