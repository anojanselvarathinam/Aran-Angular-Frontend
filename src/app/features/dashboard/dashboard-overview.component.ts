import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

interface KpiCard {
  label: string;
  value: string;
  trend: string;
  trendPositive: boolean;
  period: string;
  icon: string;
}

interface AdminAction {
  title: string;
  count: string;
  severity: 'high' | 'medium' | 'info';
  icon: string;
}

interface ActivityItem {
  title: string;
  subtitle: string;
  time: string;
  icon: string;
}

@Component({
  selector: 'app-dashboard-overview',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard-overview.component.html',
  styleUrl: './dashboard-overview.component.css',
})
export class DashboardOverviewComponent {
  readonly kpis: KpiCard[] = [
    {
      label: 'Total Users',
      value: '24,860',
      trend: '+6.8%',
      trendPositive: true,
      period: 'vs last 7 days',
      icon: 'users',
    },
    {
      label: 'SOS Received',
      value: '312',
      trend: '+12.6%',
      trendPositive: true,
      period: 'vs last 7 days',
      icon: 'bell-alert',
    },
    {
      label: 'Service Bookings',
      value: '1,286',
      trend: '+4.9%',
      trendPositive: true,
      period: 'vs last 7 days',
      icon: 'calendar',
    },
    {
      label: 'Pending Approvals',
      value: '56',
      trend: '+3.7%',
      trendPositive: true,
      period: 'vs last 7 days',
      icon: 'clipboard-check',
    },
  ];

  readonly pendingActions: AdminAction[] = [
    {
      title: 'SOS forwarding failed (server/contact issue)',
      count: '3 items',
      severity: 'high',
      icon: 'alert-triangle',
    },
    {
      title: 'User approvals pending (providers / general users)',
      count: '18 items',
      severity: 'medium',
      icon: 'user',
    },
    {
      title: 'Complaints to resolve',
      count: '7 items',
      severity: 'medium',
      icon: 'chat',
    },
    {
      title: 'Supply shortage alerts (shelters)',
      count: '2 items',
      severity: 'info',
      icon: 'box',
    },
  ];

  readonly recentActivities: ActivityItem[] = [
    {
      title: 'SOS received (ID: SOS-1045)',
      subtitle: 'Colombo 05',
      time: 'Today, 10:24 AM',
      icon: 'bell',
    },
    {
      title: 'Relief request approved (REQ-0821)',
      subtitle: 'Food packs – Shelter A',
      time: 'Today, 09:40 AM',
      icon: 'check',
    },
    {
      title: 'Donation offer added (DON-0344)',
      subtitle: '50 food packs',
      time: 'Today, 09:10 AM',
      icon: 'box',
    },
    {
      title: 'Service booking completed (NF-9921)',
      subtitle: 'AC Repair – LKR 28,000',
      time: 'Yesterday, 06:35 PM',
      icon: 'tool',
    },
    {
      title: 'Complaint submitted (CMP-0187)',
      subtitle: 'Service delay',
      time: 'Yesterday, 04:12 PM',
      icon: 'chat',
    },
  ];
}

export { DashboardOverviewComponent as DashboardOverview };
export { DashboardOverviewComponent as DashboardComponent };
