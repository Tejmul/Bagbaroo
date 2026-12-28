import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { MoneyDto } from '../../common/dto/common.dto.js';
import { CityName, MobilePhone, PersonName, Text } from '../../common/dto/validators.js';
import { RichDocDto } from '../../common/rich-text/rich-text.dto.js';
import { PublicPackageDto } from '../packages/packages.dto.js';
import { SearchQuery } from '../users/users.dto.js';

const MEALS = ['breakfast', 'lunch', 'dinner'] as const;
const GROUPS = ['family', 'friends', 'couple', 'solo'] as const;
export const REQUEST_STATUSES = [
  'draft',
  'pending_admin',
  'open_for_quotes',
  'quotes_received',
  'date_change_requested',
  'quotation_sent',
  'changes_requested',
  'accepted',
  'declined',
  'expired',
  'no_quotes',
  'cancelled',
] as const;
type Meal = 'breakfast' | 'lunch' | 'dinner';

// ── input ───────────────────────────────────────────────────────────

export class CreateTripRequestDto {
  @IsOptional()
  @IsUUID()
  destinationId?: string;
  @IsOptional()
  @IsUUID()
  packageId?: string;
}

export class UpdateTripRequestDto {
  @IsOptional()
  @IsUUID()
  destinationId?: string;
  @ValidateIf((o: UpdateTripRequestDto) => o.packageId !== null && o.packageId !== undefined)
  @IsUUID()
  packageId?: string | null;
  @IsOptional()
  @IsISO8601({ strict: true }, { message: 'Choose a date and time' })
  departAt?: string;
  @IsOptional()
  @CityName()
  departureCity?: string;
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  nights?: number;
  @IsOptional()
  @IsIn([3, 4, 5])
  starRating?: number;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @ArrayUnique()
  @IsIn(MEALS, { each: true })
  meals?: ('breakfast' | 'lunch' | 'dinner')[];
  @IsOptional()
  @IsIn(GROUPS)
  groupType?: 'family' | 'friends' | 'couple' | 'solo';
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  adults?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  children?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10)
  infants?: number;
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  rooms?: number;
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(11)
  wizardStep?: number;
}

export class TravellerInputDto {
  @PersonName()
  fullName: string;
  /** Needed from age 12. Must be left out for a child. */
  @IsOptional()
  @MobilePhone()
  phone?: string;
  @IsInt({ message: 'Enter an age' })
  @Min(0)
  @Max(120)
  age: number;
  @IsIn(['male', 'female', 'other'], { message: 'Choose one' })
  gender: 'male' | 'female' | 'other';
}

export class UpdateTravellersDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => TravellerInputDto)
  travellers: TravellerInputDto[];
}

export class SubmitTripRequestDto {
  @IsIn(['basic', 'specification'])
  planType: 'basic' | 'specification';
  @IsOptional()
  @Text(2000, 0)
  specificationMessage?: string;
}

export class ConfirmDateDto {
  @IsISO8601({ strict: true }, { message: 'Choose a date and time' })
  departAt: string;
}

export class AdminRequestsQuery extends SearchQuery {
  @IsOptional()
  @IsIn(REQUEST_STATUSES)
  status?: (typeof REQUEST_STATUSES)[number];
  @IsOptional()
  @IsUUID()
  destinationId?: string;
}

export class VendorIdsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @IsUUID(undefined, { each: true })
  vendorIds: string[];
}

export class DeadlineDto {
  @IsISO8601({ strict: true })
  respondBy: string;
}

export class AskNewDateDto {
  @Text(500)
  note: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @Matches(/^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, { each: true, message: 'Use a date like 2027-02-14' })
  proposedDates?: string[];
}

export class RequestVendorParam {
  @IsUUID()
  id: string;
  @IsUUID()
  vendorId: string;
}

export class DeclineRequestDto {
  @IsOptional()
  @Text(500, 0)
  reason?: string;
}

export class VendorRequestsQuery {
  @IsOptional()
  @IsIn(['new', 'sent', 'won', 'closed'])
  tab?: 'new' | 'sent' | 'won' | 'closed';
}

// ── output: the user's own request ──────────────────────────────────

export class RequestDestinationDto {
  id: string;
  name: string;
  country: string;
  scope: 'domestic' | 'international';
  timezone: string;
}
export class RequestPackageDto {
  id: string;
  title: string;
  places: string[];
}
export class TravellerDto {
  id: string;
  fullName: string;
  phone: string | null;
  age: number;
  gender: 'male' | 'female' | 'other';
  isLead: boolean;
}
export class QuotationSummaryDto {
  version: number;
  status: 'sent' | 'accepted' | 'changes_requested' | 'declined' | 'expired';
  total: MoneyDto;
  validUntil: Date | null;
}
export class RequestBookingDto {
  id: string;
  reference: string;
  status: 'awaiting_payment' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  paymentStatus: 'unpaid' | 'advance' | 'paid';
}
export class DateChangeDto {
  note: string;
  proposedDates: string[];
}

export class UserTripRequestDto {
  id: string;
  reference: string;
  status:
    | 'draft'
    | 'pending_admin'
    | 'open_for_quotes'
    | 'quotes_received'
    | 'date_change_requested'
    | 'quotation_sent'
    | 'changes_requested'
    | 'accepted'
    | 'declined'
    | 'expired'
    | 'no_quotes'
    | 'cancelled';
  nextAction: 'continue' | 'choose_date' | 'decide' | 'wait' | 'none';
  planType: 'basic' | 'specification' | null;
  destination: RequestDestinationDto | null;
  package: RequestPackageDto | null;
  departAt: Date | null;
  departureCity: string | null;
  nights: number | null;
  starRating: number | null;
  meals: Meal[];
  groupType: 'family' | 'friends' | 'couple' | 'solo' | null;
  adults: number;
  children: number;
  infants: number;
  rooms: number;
  specificationMessage: string | null;
  basicPrice: MoneyDto | null;
  travellers: TravellerDto[];
  quotation: QuotationSummaryDto | null;
  booking: RequestBookingDto | null;
  dateChange: DateChangeDto | null;
  wizardStep: number;
  submittedAt: Date | null;
}
export class UserTripRequestListDto {
  items: UserTripRequestDto[];
}

export class BasicPlanDto {
  package: PublicPackageDto;
  price: MoneyDto;
}
export class PlanOptionsDto {
  basic: BasicPlanDto | null;
  specification: boolean;
}

// ── output: what a vendor may know ──────────────────────────────────

export class VendorPackageDto {
  title: string;
  places: string[];
  itinerary: RichDocDto;
  inclusions: RichDocDto;
  exclusions: RichDocDto;
}
export class VendorQuotationSummaryDto {
  version: number;
  status: 'draft' | 'submitted';
  total: MoneyDto;
}
export class VendorDestinationDto {
  id: string;
  name: string;
  country: string;
  timezone: string;
}

/** No travellers, no user, no names, no phones, no final quotation, no other vendors. API.md section 9. */
export class VendorRequestDto {
  id: string;
  reference: string;
  planType: 'basic' | 'specification';
  invitationStatus: 'invited' | 'viewed' | 'quoted' | 'declined' | 'not_selected' | 'selected';
  respondBy: Date;
  canQuote: boolean;
  destination: VendorDestinationDto;
  package: VendorPackageDto | null;
  departAt: Date;
  departureCity: string;
  nights: number;
  starRating: number;
  meals: Meal[];
  groupType: 'family' | 'friends' | 'couple' | 'solo';
  adults: number;
  children: number;
  infants: number;
  childAges: number[];
  rooms: number;
  requestMessage: string | null;
  myQuotation: VendorQuotationSummaryDto | null;
  bookingId: string | null;
}
export class VendorRequestListDto {
  items: VendorRequestDto[];
}

// ── output: everything, for the admin ───────────────────────────────

export class RequestUserDto {
  id: string;
  displayName: string;
  phone: string;
}
export class RequestVendorQuotationDto {
  id: string;
  version: number;
  total: MoneyDto;
  submittedAt: Date;
}
export class RequestVendorDto {
  vendorId: string;
  companyName: string;
  status: 'invited' | 'viewed' | 'quoted' | 'declined' | 'not_selected' | 'selected';
  respondBy: Date;
  declineReason: string | null;
  quotation: RequestVendorQuotationDto | null;
}
export class AdminFinalQuotationSummaryDto {
  version: number;
  status: 'draft' | 'sent' | 'accepted' | 'changes_requested' | 'declined' | 'expired' | 'superseded';
  total: MoneyDto;
  sourceVendorQuotationId: string | null;
  vendorTotal: MoneyDto | null;
  difference: MoneyDto | null;
  validUntil: Date | null;
  userNote: string | null;
}
export class HistoryEntryDto {
  at: Date;
  actorRole: string;
  actorName: string;
  action: string;
  detail: Record<string, unknown> | null;
}
export class AdminTripRequestDto extends UserTripRequestDto {
  user: RequestUserDto;
  vendors: RequestVendorDto[];
  finalQuotation: AdminFinalQuotationSummaryDto | null;
  closedReason: string | null;
  /** Filled on the single-request endpoint only. */
  history: HistoryEntryDto[];
}
export class AdminTripRequestListDto {
  items: AdminTripRequestDto[];
  nextCursor: string | null;
}
