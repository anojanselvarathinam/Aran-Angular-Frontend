import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export type ReportTab = 'nearfix' | 'rescuelink';
export type DateRange = 'all' | 'this-month' | 'last-month' | 'last-7-days';

// --- NearFix Commercial Data Types ---
export type JobStatus = 'Completed' | 'In Progress' | 'Cancelled';
export type PaymentStatus = 'Paid' | 'Payment Pending' | 'Payment Held';
export type CommissionSettlementStatus =
  | 'Collected'
  | 'Pending Settlement'
  | 'Reversed / Adjusted'
  | 'Not Eligible';

export interface CommercialBookingRecord {
  id: string; // e.g. 'NF-7210'
  serviceName: string;
  providerPseudonym: string;
  customerPseudonym: string;
  jobStatus: JobStatus;
  paymentStatus: PaymentStatus;
  laborAmount: number; // Eligible labor in LKR
  materialsAmount: number; // Separately itemized materials in LKR (strictly excluded from commission)
  date: string; // ISO format: 'YYYY-MM-DD'
  commissionSettlementStatus: CommissionSettlementStatus;
  adjustmentNote?: string;
}

// --- RescueLink LK Humanitarian Data Types ---
export type SosServerStatus = 'Server Acknowledged' | 'Offline Draft (Not sent)';
export type SosReviewStatus = 'Review Pending' | 'Triage Logged' | 'Dispatch Initiated';
export type AlertVerificationState = 'Verified by Agency' | 'Community Report' | 'Pending Verification';

export interface HumanitarianSosRecord {
  id: string; // e.g. 'SOS-301'
  district: string; // Aggregate district only (no exact coordinates/addresses)
  emergencyType: string;
  reportedAt: string; // ISO date 'YYYY-MM-DD'
  serverStatus: SosServerStatus; // Offline drafts must NOT be counted as server-received
  reviewStatus: SosReviewStatus; // Server receipt is strictly distinct from rescue dispatch
}

export interface HumanitarianAlertSummary {
  id: string;
  title: string;
  category: string;
  district: string;
  verificationState: AlertVerificationState;
  date: string;
}

export interface ConfirmedDonationRecord {
  id: string;
  itemCategory: string;
  itemDescription: string;
  quantityConfirmed: number;
  unit: string;
  district: string;
  date: string;
  isDelivered: boolean; // Delivered aid vs pending delivery
}

export interface VolunteerDeliveryRecord {
  id: string;
  initiativeName: string;
  district: string;
  volunteersAssigned: number;
  status: 'Delivery Confirmed' | 'Pending Confirmation';
  date: string;
}

/**
 * Calculates progressive commission on eligible labor under the 6 Nov 2026 commission-only model:
 * - 10% on the first LKR 10,000 of eligible labor
 * - 15% on the next LKR 40,000 (LKR 10,001 - 50,000)
 * - 20% on eligible labor above LKR 50,000
 * Separately itemized materials and parts are strictly excluded.
 */
export function calculateProgressiveCommission(laborAmount: number): number {
  if (laborAmount <= 0) return 0;
  let commission = 0;

  // Tier 1: First 10,000 at 10%
  const tier1Labor = Math.min(laborAmount, 10000);
  commission += tier1Labor * 0.10;

  // Tier 2: Next 40,000 (10,001 to 50,000) at 15%
  if (laborAmount > 10000) {
    const tier2Labor = Math.min(laborAmount - 10000, 40000);
    commission += tier2Labor * 0.15;
  }

  // Tier 3: Above 50,000 at 20%
  if (laborAmount > 50000) {
    const tier3Labor = laborAmount - 50000;
    commission += tier3Labor * 0.20;
  }

  return Math.round(commission);
}

@Component({
  selector: 'app-reports-analytics',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './reports-analytics.component.html',
  styleUrl: './reports-analytics.component.css',
})
export class ReportsAnalyticsComponent {
  // Navigation & Filtering
  readonly activeTab = signal<ReportTab>('nearfix');
  readonly selectedDateRange = signal<DateRange>('all');

  // --- NearFix Commercial Bookings Dataset ---
  readonly allCommercialBookings = signal<CommercialBookingRecord[]>([
    {
      id: 'NF-7210',
      serviceName: 'Plumbing Repair',
      providerPseudonym: 'Provider #SP-2031',
      customerPseudonym: 'Customer #C-4819',
      jobStatus: 'Completed',
      paymentStatus: 'Paid',
      laborAmount: 15000, // 10k@10% (1,000) + 5k@15% (750) = 1,750
      materialsAmount: 5000, // Excluded from commission
      date: '2026-11-20',
      commissionSettlementStatus: 'Collected',
    },
    {
      id: 'NF-7211',
      serviceName: 'Electrical Service',
      providerPseudonym: 'Provider #SP-1094',
      customerPseudonym: 'Customer #C-3102',
      jobStatus: 'Completed',
      paymentStatus: 'Paid',
      laborAmount: 50000, // 10k@10% (1,000) + 40k@15% (6,000) = 7,000
      materialsAmount: 12000, // Excluded from commission
      date: '2026-11-18',
      commissionSettlementStatus: 'Collected',
    },
    {
      id: 'NF-7212',
      serviceName: 'Carpentry & Fitting',
      providerPseudonym: 'Provider #SP-3180',
      customerPseudonym: 'Customer #C-7740',
      jobStatus: 'Completed',
      paymentStatus: 'Paid',
      laborAmount: 20000, // 10k@10% (1,000) + 10k@15% (1,500) = 2,500
      materialsAmount: 8000, // Excluded
      date: '2026-11-21',
      commissionSettlementStatus: 'Pending Settlement',
    },
    {
      id: 'NF-7213',
      serviceName: 'Appliance Repair',
      providerPseudonym: 'Provider #SP-4082',
      customerPseudonym: 'Customer #C-5529',
      jobStatus: 'Completed',
      paymentStatus: 'Paid',
      laborAmount: 8000, // 8k@10% = 800
      materialsAmount: 2500, // Excluded
      date: '2026-11-15',
      commissionSettlementStatus: 'Reversed / Adjusted',
      adjustmentNote: 'Post-service warranty dispute; provider fee waived and commission reversed.',
    },
    {
      id: 'NF-7214',
      serviceName: 'Plumbing Repair',
      providerPseudonym: 'Provider #SP-2031',
      customerPseudonym: 'Customer #C-9041',
      jobStatus: 'In Progress',
      paymentStatus: 'Payment Pending',
      laborAmount: 12000,
      materialsAmount: 4000,
      date: '2026-11-21',
      commissionSettlementStatus: 'Not Eligible', // Unfinished job; no commission
    },
    {
      id: 'NF-7215',
      serviceName: 'Electrical Service',
      providerPseudonym: 'Provider #SP-1094',
      customerPseudonym: 'Customer #C-6218',
      jobStatus: 'Completed',
      paymentStatus: 'Payment Held',
      laborAmount: 35000, // 10k@10% (1,000) + 25k@15% (3,750) = 4,750
      materialsAmount: 6000,
      date: '2026-11-19',
      commissionSettlementStatus: 'Pending Settlement',
      adjustmentNote: 'Payout held pending dispute resolution.',
    },
    {
      id: 'NF-6840',
      serviceName: 'Electrical Wiring & Renovation',
      providerPseudonym: 'Provider #SP-1092',
      customerPseudonym: 'Customer #C-1802',
      jobStatus: 'Completed',
      paymentStatus: 'Paid',
      laborAmount: 70000, // 10k@10% (1k) + 40k@15% (6k) + 20k@20% (4k) = 11,000
      materialsAmount: 25000, // Excluded
      date: '2026-10-28', // October 2026
      commissionSettlementStatus: 'Collected',
    },
    {
      id: 'NF-6835',
      serviceName: 'Painting & Plastering',
      providerPseudonym: 'Provider #SP-2910',
      customerPseudonym: 'Customer #C-4410',
      jobStatus: 'Completed',
      paymentStatus: 'Paid',
      laborAmount: 40000, // 10k@10% (1k) + 30k@15% (4,500) = 5,500
      materialsAmount: 15000, // Excluded
      date: '2026-10-15', // October 2026
      commissionSettlementStatus: 'Collected',
    },
  ]);

  // --- RescueLink LK Humanitarian Dataset ---
  readonly allHumanitarianSos = signal<HumanitarianSosRecord[]>([
    {
      id: 'SOS-301',
      district: 'Colombo District',
      emergencyType: 'Flash Flood Evacuation',
      reportedAt: '2026-11-20',
      serverStatus: 'Server Acknowledged',
      reviewStatus: 'Triage Logged',
    },
    {
      id: 'SOS-302',
      district: 'Gampaha District',
      emergencyType: 'Rising Water Advisory',
      reportedAt: '2026-11-21',
      serverStatus: 'Server Acknowledged',
      reviewStatus: 'Review Pending',
    },
    {
      id: 'SOS-303',
      district: 'Kalutara District',
      emergencyType: 'Elderly Assistance Request',
      reportedAt: '2026-11-19',
      serverStatus: 'Server Acknowledged',
      reviewStatus: 'Dispatch Initiated',
    },
    {
      id: 'SOS-304',
      district: 'Galle District',
      emergencyType: 'Landslide Warning Area',
      reportedAt: '2026-11-18',
      serverStatus: 'Server Acknowledged',
      reviewStatus: 'Triage Logged',
    },
    {
      id: 'SOS-DRAFT-01',
      district: 'Ratnapura District',
      emergencyType: 'Offline Draft Form',
      reportedAt: '2026-11-21',
      serverStatus: 'Offline Draft (Not sent)', // STRICTLY EXCLUDED from server-received count!
      reviewStatus: 'Review Pending',
    },
    {
      id: 'SOS-305',
      district: 'Matara District',
      emergencyType: 'River Overflow Assistance',
      reportedAt: '2026-10-25',
      serverStatus: 'Server Acknowledged',
      reviewStatus: 'Triage Logged',
    },
  ]);

  readonly allAlertSummaries = signal<HumanitarianAlertSummary[]>([
    {
      id: 'ALT-101',
      title: 'Kelani River Rising Water Warning',
      category: 'Flood Advisory',
      district: 'Colombo / Gampaha',
      verificationState: 'Verified by Agency',
      date: '2026-11-20',
    },
    {
      id: 'ALT-102',
      title: 'Southern Expressway Heavy Rain Alert',
      category: 'Weather Warning',
      district: 'Galle / Matara',
      verificationState: 'Verified by Agency',
      date: '2026-11-19',
    },
    {
      id: 'ALT-103',
      title: 'Localized Drainage Blockage in Wellawatte',
      category: 'Community Waterlogging',
      district: 'Colombo',
      verificationState: 'Community Report',
      date: '2026-11-21',
    },
    {
      id: 'ALT-104',
      title: 'Minor Slope Soil Movement Observed',
      category: 'Landslide Watch',
      district: 'Kalutara',
      verificationState: 'Pending Verification',
      date: '2026-11-21',
    },
    {
      id: 'ALT-098',
      title: 'High Tide Coastal Inundation Advisory',
      category: 'Coastal Surge',
      district: 'Colombo',
      verificationState: 'Verified by Agency',
      date: '2026-10-22',
    },
  ]);

  readonly allConfirmedDonations = signal<ConfirmedDonationRecord[]>([
    {
      id: 'DON-201',
      itemCategory: 'Food Supplies',
      itemDescription: 'Dry Ration Packages',
      quantityConfirmed: 1450,
      unit: 'packs',
      district: 'Colombo',
      date: '2026-11-20',
      isDelivered: true,
    },
    {
      id: 'DON-202',
      itemCategory: 'Water & Hydration',
      itemDescription: 'Clean Bottled Water (5L)',
      quantityConfirmed: 3200,
      unit: 'liters',
      district: 'Gampaha',
      date: '2026-11-19',
      isDelivered: true,
    },
    {
      id: 'DON-203',
      itemCategory: 'Medical & First Aid',
      itemDescription: 'Essential First Aid Kits',
      quantityConfirmed: 85,
      unit: 'kits',
      district: 'Kalutara',
      date: '2026-11-21',
      isDelivered: false, // Pending delivery confirmation
    },
    {
      id: 'DON-190',
      itemCategory: 'Bedding',
      itemDescription: 'Emergency Blankets',
      quantityConfirmed: 600,
      unit: 'blankets',
      district: 'Galle',
      date: '2026-10-20',
      isDelivered: true,
    },
  ]);

  readonly allVolunteerDeliveries = signal<VolunteerDeliveryRecord[]>([
    {
      id: 'VOL-401',
      initiativeName: 'Colombo Flood Basin Ration Distribution',
      district: 'Colombo',
      volunteersAssigned: 18,
      status: 'Delivery Confirmed',
      date: '2026-11-20',
    },
    {
      id: 'VOL-402',
      initiativeName: 'Gampaha Safe Drinking Water Shuttle',
      district: 'Gampaha',
      volunteersAssigned: 12,
      status: 'Delivery Confirmed',
      date: '2026-11-19',
    },
    {
      id: 'VOL-403',
      initiativeName: 'Kalutara Medical Kits Dispatch',
      district: 'Kalutara',
      volunteersAssigned: 8,
      status: 'Pending Confirmation',
      date: '2026-11-21',
    },
    {
      id: 'VOL-390',
      initiativeName: 'Southern Coastal Relief Dispatch',
      district: 'Galle',
      volunteersAssigned: 14,
      status: 'Delivery Confirmed',
      date: '2026-10-21',
    },
  ]);

  // --- Filtering Helpers ---
  private isDateInRange(dateStr: string, range: DateRange): boolean {
    if (range === 'all') return true;
    if (range === 'this-month') return dateStr.startsWith('2026-11');
    if (range === 'last-month') return dateStr.startsWith('2026-10');
    if (range === 'last-7-days') {
      // 2026-11-15 to 2026-11-21 inclusive
      return dateStr >= '2026-11-15' && dateStr <= '2026-11-21';
    }
    return true;
  }

  // --- Filtered Datasets ---
  readonly filteredCommercialBookings = computed(() => {
    const range = this.selectedDateRange();
    return this.allCommercialBookings().filter((b) => this.isDateInRange(b.date, range));
  });

  readonly filteredSosRecords = computed(() => {
    const range = this.selectedDateRange();
    return this.allHumanitarianSos().filter((s) => this.isDateInRange(s.reportedAt, range));
  });

  readonly filteredAlerts = computed(() => {
    const range = this.selectedDateRange();
    return this.allAlertSummaries().filter((a) => this.isDateInRange(a.date, range));
  });

  readonly filteredDonations = computed(() => {
    const range = this.selectedDateRange();
    return this.allConfirmedDonations().filter((d) => this.isDateInRange(d.date, range));
  });

  readonly filteredDeliveries = computed(() => {
    const range = this.selectedDateRange();
    return this.allVolunteerDeliveries().filter((v) => this.isDateInRange(v.date, range));
  });

  // --- NearFix Commercial Analytics (Progressive Commission & Revenue Isolation) ---
  readonly totalBookingsCount = computed(() => this.filteredCommercialBookings().length);

  readonly completedJobsCount = computed(
    () => this.filteredCommercialBookings().filter((b) => b.jobStatus === 'Completed').length
  );

  readonly paidCompletedJobsCount = computed(
    () =>
      this.filteredCommercialBookings().filter(
        (b) => b.jobStatus === 'Completed' && b.paymentStatus === 'Paid'
      ).length
  );

  readonly outstandingOrDisputedCount = computed(
    () =>
      this.filteredCommercialBookings().filter(
        (b) => b.jobStatus !== 'Completed' || b.paymentStatus !== 'Paid'
      ).length
  );

  // Eligible labor for completed & paid jobs only
  readonly eligibleLaborTotal = computed(() => {
    return this.filteredCommercialBookings()
      .filter((b) => b.jobStatus === 'Completed' && b.paymentStatus === 'Paid')
      .reduce((sum, b) => sum + b.laborAmount, 0);
  });

  // Itemized materials are strictly excluded from commission
  readonly itemizedMaterialsTotal = computed(() => {
    return this.filteredCommercialBookings().reduce((sum, b) => sum + b.materialsAmount, 0);
  });

  // Commission due (earned on eligible completed and paid jobs)
  readonly commissionDueTotal = computed(() => {
    return this.filteredCommercialBookings()
      .filter((b) => b.jobStatus === 'Completed' && b.paymentStatus === 'Paid')
      .reduce((sum, b) => sum + calculateProgressiveCommission(b.laborAmount), 0);
  });

  // Commission collected (only simulated settled records count toward realized revenue)
  readonly commissionCollectedTotal = computed(() => {
    return this.filteredCommercialBookings()
      .filter(
        (b) =>
          b.jobStatus === 'Completed' &&
          b.paymentStatus === 'Paid' &&
          b.commissionSettlementStatus === 'Collected'
      )
      .reduce((sum, b) => sum + calculateProgressiveCommission(b.laborAmount), 0);
  });

  // Commission reversed or adjusted
  readonly commissionAdjustedTotal = computed(() => {
    return this.filteredCommercialBookings()
      .filter((b) => b.commissionSettlementStatus === 'Reversed / Adjusted')
      .reduce((sum, b) => sum + calculateProgressiveCommission(b.laborAmount), 0);
  });

  // --- RescueLink LK Humanitarian Analytics ---
  // Server-received SOS reports (STRICTLY EXCLUDES offline unsent drafts!)
  readonly serverReceivedSosCount = computed(
    () =>
      this.filteredSosRecords().filter((s) => s.serverStatus === 'Server Acknowledged').length
  );

  // Offline SOS drafts (Explicitly labeled "Not sent")
  readonly offlineDraftsCount = computed(
    () =>
      this.filteredSosRecords().filter((s) => s.serverStatus === 'Offline Draft (Not sent)').length
  );

  // Awaiting human triage review
  readonly sosAwaitingReviewCount = computed(
    () =>
      this.filteredSosRecords().filter(
        (s) => s.serverStatus === 'Server Acknowledged' && s.reviewStatus === 'Review Pending'
      ).length
  );

  // First-responder dispatch initiated
  readonly sosDispatchInitiatedCount = computed(
    () =>
      this.filteredSosRecords().filter(
        (s) => s.serverStatus === 'Server Acknowledged' && s.reviewStatus === 'Dispatch Initiated'
      ).length
  );

  // Verified disaster alerts
  readonly verifiedAlertsCount = computed(
    () =>
      this.filteredAlerts().filter((a) => a.verificationState === 'Verified by Agency').length
  );

  // Community disaster alerts (unverified)
  readonly communityAlertsCount = computed(
    () =>
      this.filteredAlerts().filter((a) => a.verificationState === 'Community Report').length
  );

  // Confirmed delivered aid quantity (e.g. food packages, water liters)
  readonly confirmedDeliveredCount = computed(
    () => this.filteredDonations().filter((d) => d.isDelivered).length
  );

  // Pending volunteer delivery confirmations
  readonly pendingDeliveriesCount = computed(
    () => this.filteredDeliveries().filter((v) => v.status === 'Pending Confirmation').length
  );

  // UI Actions
  setTab(tab: ReportTab): void {
    this.activeTab.set(tab);
  }

  setDateRange(event: Event): void {
    const target = event.target as HTMLSelectElement;
    this.selectedDateRange.set(target.value as DateRange);
  }

  resetDateRange(): void {
    this.selectedDateRange.set('all');
  }

  getCommission(laborAmount: number): number {
    return calculateProgressiveCommission(laborAmount);
  }
}
