import { IsIn, IsInt, IsISO8601, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { MoneyDto } from '../../common/dto/common.dto.js';
import { Text } from '../../common/dto/validators.js';
import { PageQuery } from '../../common/pagination/pagination.dto.js';
import { ItineraryItemDto } from '../chat/chat.dto.js';

const KINDS = ['transfer', 'stay', 'activity', 'meal', 'other'] as const;

class BookingBaseDto {
  id: string;
  reference: string;
  status: 'awaiting_payment' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  destination: string;
  country: string;
  timezone: string;
  departAt: Date;
  nights: number;
  chatId: string | null;
  itinerary: ItineraryItemDto[];
  createdAt: Date;
}

export class UserBookingDto extends BookingBaseDto {
  requestId: string;
  paymentStatus: 'unpaid' | 'advance' | 'paid';
  amount: MoneyDto;
  cancelledReason: string | null;
}

export class UserBookingListDto {
  items: UserBookingDto[];
}

/** No traveller identity, no price the user pays. */
export class VendorBookingDto extends BookingBaseDto {
  departureCity: string;
  starRating: number;
  meals: ('breakfast' | 'lunch' | 'dinner')[];
  groupType: 'family' | 'friends' | 'couple' | 'solo';
  adults: number;
  children: number;
  infants: number;
  childAges: number[];
  rooms: number;
  requestMessage: string | null;
}

export class VendorBookingListDto {
  items: VendorBookingDto[];
}

export class BookingPersonDto {
  id: string;
  name: string;
  phone: string;
}

export class BookingVendorDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactPhone: string;
  email: string;
}

export class BookingTravellerDto {
  id: string;
  fullName: string;
  phone: string | null;
  age: number;
  gender: 'male' | 'female' | 'other';
  isLead: boolean;
}

export class PaymentDto {
  id: string;
  amount: MoneyDto;
  note: string;
  recordedAt: Date;
}

export class AdminBookingDto extends UserBookingDto {
  user: BookingPersonDto;
  vendor: BookingVendorDto | null;
  travellers: BookingTravellerDto[];
  payments: PaymentDto[];
  vendorTotal: MoneyDto | null;
}

export class AdminBookingListDto {
  items: AdminBookingDto[];
  nextCursor: string | null;
}

export class BookingsQuery extends PageQuery {
  @IsOptional()
  @IsIn(['awaiting_payment', 'confirmed', 'in_progress', 'completed', 'cancelled'])
  status?: 'awaiting_payment' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  @IsOptional()
  @IsIn(['unpaid', 'advance', 'paid'])
  paymentStatus?: 'unpaid' | 'advance' | 'paid';
}

export class RecordPaymentDto {
  /** In paise. */
  @IsInt()
  @Min(1)
  @Max(2_000_000_000)
  amount: number;
  @IsIn(['advance', 'full'])
  kind: 'advance' | 'full';
  @Text(300, 0)
  note: string;
}

export class AssignVendorDto {
  @IsUUID()
  vendorId: string;
}

export class CreateItineraryItemDto {
  @IsISO8601({ strict: true })
  startsAt: string;
  @IsOptional()
  @IsISO8601({ strict: true })
  endsAt?: string;
  @Text(120)
  title: string;
  @Text(1000, 0)
  details: string;
  @IsIn(KINDS)
  kind: 'transfer' | 'stay' | 'activity' | 'meal' | 'other';
}

export class UpdateItineraryItemDto {
  @IsOptional()
  @IsISO8601({ strict: true })
  startsAt?: string;
  @IsOptional()
  @IsISO8601({ strict: true })
  endsAt?: string;
  @IsOptional()
  @Text(120)
  title?: string;
  @IsOptional()
  @Text(1000, 0)
  details?: string;
  @IsOptional()
  @IsIn(KINDS)
  kind?: 'transfer' | 'stay' | 'activity' | 'meal' | 'other';
}

export class ItemParam {
  @IsUUID()
  id: string;
  @IsUUID()
  itemId: string;
}
