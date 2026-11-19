import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

export interface BookingSummary {
  id: string;
  customerName: string;
  providerName: string;
  providerId: string;
  serviceName: string;
  bookedOn: string;
  status: 'In Progress' | 'Completed' | 'Pending';
}

export interface QuoteLineItem {
  description: string;
  amount: number;
}

export interface ItemizedQuote {
  items: QuoteLineItem[];
  totalPayable: number;
  status: 'Approved';
  isCustomerApproved: boolean;
}

export interface TimelineStep {
  title: string;
  timeOrStatus: string;
  state: 'completed' | 'ongoing' | 'pending';
}

@Component({
  selector: 'app-service-booking-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './service-booking-detail.component.html',
  styleUrl: './service-booking-detail.component.css',
})
export class ServiceBookingDetailComponent {
  readonly booking: BookingSummary = {
    id: 'NF-7210',
    customerName: 'Kasun Fernando',
    providerName: 'Nimal Perera',
    providerId: 'SP-2031',
    serviceName: 'Plumbing Repair',
    bookedOn: 'Today, 10:20 AM',
    status: 'In Progress',
  };

  readonly quote: ItemizedQuote = {
    items: [
      {
        description: 'Labor Charge (Eligible)',
        amount: 15000,
      },
      {
        description: 'Materials / Parts (Excluded)',
        amount: 5000,
      },
    ],
    totalPayable: 20000,
    status: 'Approved',
    isCustomerApproved: true,
  };

  readonly timeline: TimelineStep[] = [
    {
      title: 'Booking Requested',
      timeOrStatus: 'Today, 10:20 AM',
      state: 'completed',
    },
    {
      title: 'Quote Submitted',
      timeOrStatus: 'Today, 10:35 AM',
      state: 'completed',
    },
    {
      title: 'Quote Approved by Customer',
      timeOrStatus: 'Today, 10:50 AM',
      state: 'completed',
    },
    {
      title: 'Service In Progress',
      timeOrStatus: 'Ongoing',
      state: 'ongoing',
    },
    {
      title: 'Job Completed',
      timeOrStatus: 'Pending',
      state: 'pending',
    },
    {
      title: 'Payment Confirmed',
      timeOrStatus: 'Pending',
      state: 'pending',
    },
  ];
}

export { ServiceBookingDetailComponent as ServiceBookingComponent };
