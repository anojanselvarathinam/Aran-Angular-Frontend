import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

export interface KpiCard {
  label: string;
  value: string;
  trend: string;
  trendType: 'neutral' | 'attention' | 'info';
  period: string;
  icon: 'users' | 'bell-alert' | 'calendar' | 'clipboard-check';
  route: string;
  ariaLabel: string;
}

export interface AdminAction {
  title: string;
  description: string;
  count: string;
  severity: 'high' | 'medium' | 'info';
  icon: 'alert-triangle' | 'user' | 'chat' | 'box';
  route: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  module: 'RescueLink LK' | 'NearFix' | 'Platform';
  subtitle: string;
  time: string;
  icon: 'bell' | 'relief' | 'box' | 'tool' | 'chat' | 'user';
  route: string;
}

export interface StatusSegment {
  label: string;
  count: number;
  percentage: number;
  colorClass: string;
  darkColorClass: string;
}

@Component({
  selector: 'app-dashboard-overview',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard-overview.component.html',
  styleUrl: './dashboard-overview.component.css',
})
export class DashboardOverviewComponent {
  // Four primary KPI summary metrics
  readonly kpis: KpiCard[] = [
    {
      label: 'Total Users',
      value: '24,860',
      trend: '+6.8%',
      trendType: 'neutral',
      period: 'vs last 7 days (simulated)',
      icon: 'users',
      route: '/admin-preview/administration/users-approvals',
      ariaLabel: 'Total Users: 24,860. View User Accounts & Approvals.',
    },
    {
      label: 'SOS Received',
      value: '312',
      trend: '+12.6%',
      trendType: 'attention',
      period: 'vs last 7 days (simulated)',
      icon: 'bell-alert',
      route: '/admin-preview/rescuelink/sos-monitoring',
      ariaLabel: 'SOS Received: 312 emergency distress reports. View SOS Monitoring.',
    },
    {
      label: 'Service Bookings',
      value: '1,286',
      trend: '+4.9%',
      trendType: 'info',
      period: 'vs last 7 days (simulated)',
      icon: 'calendar',
      route: '/admin-preview/nearfix/bookings',
      ariaLabel: 'Service Bookings: 1,286 commercial bookings. View Service Bookings.',
    },
    {
      label: 'Pending Approvals',
      value: '56',
      trend: '+3.7%',
      trendType: 'attention',
      period: 'vs last 7 days (simulated)',
      icon: 'clipboard-check',
      route: '/admin-preview/administration/users-approvals',
      ariaLabel: 'Pending Approvals: 56 accounts and credentials awaiting review. View User Approvals.',
    },
  ];

  // Requires Attention — high priority operational backlog
  readonly priorityActions: AdminAction[] = [
    {
      title: 'SOS forwarding failed (server/contact issue)',
      description: 'Emergency reports with partner relay or contact issues requiring immediate manual verification',
      count: '3 items',
      severity: 'high',
      icon: 'alert-triangle',
      route: '/admin-preview/rescuelink/sos-monitoring',
    },
    {
      title: 'User approvals pending (providers / general users)',
      description: '18 high-priority service provider and disaster coordinator role change requests awaiting review',
      count: '18 items',
      severity: 'medium',
      icon: 'user',
      route: '/admin-preview/administration/users-approvals',
    },
    {
      title: 'Complaints to resolve',
      description: '7 customer workmanship and billing disputes awaiting administrative investigation',
      count: '7 items',
      severity: 'medium',
      icon: 'chat',
      route: '/admin-preview/administration/complaints-disputes',
    },
    {
      title: 'Supply shortage alerts (shelters)',
      description: '2 temporary relief shelters with emergency food ration and water inventory below minimum threshold',
      count: '2 items',
      severity: 'info',
      icon: 'box',
      route: '/admin-preview/rescuelink/shelters-inventory',
    },
  ];

  // NearFix Commercial Booking Status Distribution (Total 1,286)
  readonly bookingStatusSegments: StatusSegment[] = [
    {
      label: 'Completed',
      count: 776,
      percentage: 60.3,
      colorClass: 'bg-emerald-500',
      darkColorClass: 'dark:bg-emerald-500',
    },
    {
      label: 'In Progress',
      count: 362,
      percentage: 28.2,
      colorClass: 'bg-sky-500',
      darkColorClass: 'dark:bg-sky-500',
    },
    {
      label: 'Pending / Cancelled',
      count: 148,
      percentage: 11.5,
      colorClass: 'bg-slate-400',
      darkColorClass: 'dark:bg-slate-500',
    },
  ];

  // RescueLink LK Relief Request Status Distribution (Total 186)
  readonly reliefStatusSegments: StatusSegment[] = [
    {
      label: 'Fulfilled',
      count: 112,
      percentage: 60.2,
      colorClass: 'bg-emerald-500',
      darkColorClass: 'dark:bg-emerald-500',
    },
    {
      label: 'In Coordination',
      count: 54,
      percentage: 29.0,
      colorClass: 'bg-amber-500',
      darkColorClass: 'dark:bg-amber-500',
    },
    {
      label: 'Pending Intake',
      count: 20,
      percentage: 10.8,
      colorClass: 'bg-sky-500',
      darkColorClass: 'dark:bg-sky-500',
    },
  ];

  // Recent simulated activity with direct record links
  readonly recentActivities: ActivityItem[] = [
    {
      id: 'SOS-1045',
      title: 'SOS received (ID: SOS-1045)',
      module: 'RescueLink LK',
      subtitle: 'Colombo 05 · Server acknowledged flash flood report; queued for human triage',
      time: 'Today, 10:24 AM',
      icon: 'bell',
      route: '/admin-preview/rescuelink/sos-monitoring',
    },
    {
      id: 'RR-1001',
      title: 'Relief request approved (REQ-0821)',
      module: 'RescueLink LK',
      subtitle: 'Food packs & drinking water – Intake approved for Colombo North Relief Point',
      time: 'Today, 09:40 AM',
      icon: 'relief',
      route: '/admin-preview/rescuelink/relief-requests',
    },
    {
      id: 'DON-0344',
      title: 'Donation offer added (DON-0344)',
      module: 'RescueLink LK',
      subtitle: '50 dry ration food packs pledged for Kelani basin temporary shelter',
      time: 'Today, 09:10 AM',
      icon: 'box',
      route: '/admin-preview/rescuelink/donors-volunteers',
    },
    {
      id: 'NF-7210',
      title: 'Service booking completed (NF-9921)',
      module: 'NearFix',
      subtitle: 'AC & electrical diagnostics completed – Eligible labor LKR 28,000 recorded',
      time: 'Yesterday, 06:35 PM',
      icon: 'tool',
      route: '/admin-preview/nearfix/bookings',
    },
    {
      id: 'CMP-0187',
      title: 'Complaint submitted (CMP-0187)',
      module: 'NearFix',
      subtitle: 'Service delay allegation filed by customer – Initial review assigned',
      time: 'Yesterday, 04:12 PM',
      icon: 'chat',
      route: '/admin-preview/administration/complaints-disputes',
    },
    {
      id: 'ACC-1021',
      title: 'User role elevation requested (ACC-1021)',
      module: 'Platform',
      subtitle: 'Volunteer account requesting Disaster Relief Coordinator role for field intake',
      time: 'Yesterday, 02:45 PM',
      icon: 'user',
      route: '/admin-preview/administration/users-approvals',
    },
  ];
}

export { DashboardOverviewComponent as DashboardOverview };
export { DashboardOverviewComponent as DashboardComponent };
