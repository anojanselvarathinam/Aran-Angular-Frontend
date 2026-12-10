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

  readonly allCommercialBookings = signal<CommercialBookingRecord[]>([]);

  readonly allHumanitarianSos = signal<HumanitarianSosRecord[]>([]);

  readonly allAlertSummaries = signal<HumanitarianAlertSummary[]>([]);

  readonly allConfirmedDonations = signal<ConfirmedDonationRecord[]>([]);

  readonly allVolunteerDeliveries = signal<VolunteerDeliveryRecord[]>([]);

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
