import { maskContacts } from '../../common/masking/masking.js';
import { toItineraryItem } from '../chat/chat.mapper.js';
import type { AdminBookingDto, UserBookingDto, VendorBookingDto } from './bookings.dto.js';
import type { BookingRow } from './bookings.repository.js';

const base = (b: BookingRow) => ({
  id: b.id,
  reference: b.reference,
  status: b.status,
  destination: b.request.destination?.name ?? '',
  country: b.request.destination?.country ?? '',
  timezone: b.request.destination?.timezone ?? 'UTC',
  departAt: b.request.departAt!,
  nights: b.request.nights!,
  chatId: b.chat?.id ?? null,
  itinerary: b.itinerary.map(toItineraryItem),
  createdAt: b.createdAt,
});

export const toUserBooking = (b: BookingRow): UserBookingDto => ({
  ...base(b),
  requestId: b.requestId,
  paymentStatus: b.paymentStatus,
  amount: { amount: b.amount, currency: b.currency },
  cancelledReason: b.cancelledReason,
});

export const toVendorBooking = (b: BookingRow): VendorBookingDto => ({
  ...base(b),
  departureCity: b.request.departureCity ?? '',
  starRating: b.request.starRating!,
  meals: b.request.meals,
  groupType: b.request.groupType!,
  adults: b.request.adults,
  children: b.request.children,
  infants: b.request.infants,
  rooms: b.request.rooms,
  childAges: b.request.travellers.filter((t) => t.age < 12).map((t) => t.age),
  requestMessage: b.request.specificationMessage && maskContacts(b.request.specificationMessage).text,
});

export const toAdminBooking = (b: BookingRow): AdminBookingDto => ({
  ...toUserBooking(b),
  user: { id: b.request.user.id, name: b.request.user.displayName, phone: b.request.user.phone ?? '' },
  vendor: b.vendor && {
    id: b.vendor.id,
    companyName: b.vendor.companyName,
    contactPerson: b.vendor.contactPerson,
    contactPhone: b.vendor.contactPhone,
    email: b.vendor.profile.email ?? '',
  },
  travellers: b.request.travellers.map((t) => ({
    id: t.id,
    fullName: t.fullName,
    phone: t.phone,
    age: t.age,
    gender: t.gender,
    isLead: t.isLead,
  })),
  payments: b.payments.map((p) => ({
    id: p.id,
    amount: { amount: p.amount, currency: p.currency },
    note: p.note,
    recordedAt: p.recordedAt,
  })),
  vendorTotal: b.finalQuotation.source && {
    amount: b.finalQuotation.source.total,
    currency: b.finalQuotation.source.currency,
  },
});
