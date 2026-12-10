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
    id: '-',
    customerName: '-',
    providerName: '-',
    providerId: '-',
    serviceName: '-',
    bookedOn: '-',
    status: 'Pending',
  };

  readonly quote: ItemizedQuote = {
    items: [],
    totalPayable: 0,
    status: 'Approved',
    isCustomerApproved: false,
  };

  readonly timeline: TimelineStep[] = [];
}

export { ServiceBookingDetailComponent as ServiceBookingComponent };
