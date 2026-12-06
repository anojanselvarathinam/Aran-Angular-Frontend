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
  readonly bookings: PaymentBooking[] = [];

  readonly selectedBookingId = signal<string>('');

  readonly selectedBooking = computed<PaymentBooking | undefined>(() => {
    const id = this.selectedBookingId();
    return this.bookings.find((b) => b.id === id) || this.bookings[0];
  });

  selectBooking(id: string): void {
    this.selectedBookingId.set(id);
  }
}
