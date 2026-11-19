import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface PaymentBooking {
  id: string;
  serviceName: string;
  customerName: string;
  providerName: string;
  jobStatus: 'Completed' | 'In Progress';
  customerPaid: boolean;
  paymentStatusLabel: 'Paid' | 'Payment pending';
  completionDate?: string;
  laborAmount: number;
  materialsAmount: number;
  totalAmount: number;
}

@Component({
  selector: 'app-payments',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './payments.component.html',
  styleUrl: './payments.component.css',
})
export class PaymentsComponent {
  readonly bookings: PaymentBooking[] = [
    {
      id: 'NF-6840',
      serviceName: 'Electrical Wiring & Installation',
      customerName: 'Priyantha Silva',
      providerName: 'Suneth Jayasinghe (SP-1092)',
      jobStatus: 'Completed',
      customerPaid: true,
      paymentStatusLabel: 'Paid',
      completionDate: 'Today, 04:30 PM',
      laborAmount: 15000,
      materialsAmount: 5000,
      totalAmount: 20000,
    },
    {
      id: 'NF-7210',
      serviceName: 'Plumbing Repair',
      customerName: 'Kasun Fernando',
      providerName: 'Nimal Perera (SP-2031)',
      jobStatus: 'In Progress',
      customerPaid: false,
      paymentStatusLabel: 'Payment pending',
      completionDate: undefined,
      laborAmount: 15000,
      materialsAmount: 5000,
      totalAmount: 20000,
    },
  ];

  readonly selectedBookingId = signal<string>('NF-6840');

  readonly selectedBooking = computed(() => {
    const id = this.selectedBookingId();
    return this.bookings.find((b) => b.id === id) || this.bookings[0];
  });

  selectBooking(id: string): void {
    this.selectedBookingId.set(id);
  }
}
