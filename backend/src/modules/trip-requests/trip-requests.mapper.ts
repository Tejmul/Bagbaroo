import { maskContacts } from '../../common/masking/masking.js';
import type { RichDoc } from '../../common/rich-text/rich-text.js';
import { fromDbDate } from '../../common/time/time.js';
import { fitDays } from '../packages/day-plan.js';
import type {
  AdminTripRequestDto,
  HistoryEntryDto,
  QuotationSummaryDto,
  UserTripRequestDto,
  VendorRequestDto,
} from './trip-requests.dto.js';
import type { AdminRequestRow, UserRequestRow, VendorRequestRow } from './trip-requests.repository.js';

const money = (amount: number, currency = 'INR') => ({ amount, currency });

function nextAction(status: UserRequestRow['status']): UserTripRequestDto['nextAction'] {
  if (status === 'draft') return 'continue';
  if (status === 'date_change_requested') return 'choose_date';
  if (status === 'quotation_sent') return 'decide';
  return ['declined', 'cancelled', 'accepted'].includes(status) ? 'none' : 'wait';
}

type Shared = Omit<UserRequestRow, 'finalQuotations'> & {
  finalQuotations: Pick<
    UserRequestRow['finalQuotations'][number],
    'version' | 'status' | 'total' | 'currency' | 'validUntil'
  >[];
};

/** The user is told "we are preparing it" while vendors are slow; "no quotes yet" is the admin's concern. */
const statusForUser = (status: UserRequestRow['status']) =>
  status === 'no_quotes' || status === 'pending_admin' ? 'open_for_quotes' : status;

export function toUserRequest(r: Shared): UserTripRequestDto {
  const quotation = r.finalQuotations.find((q) => q.status !== 'draft' && q.status !== 'superseded');
  const change = r.dateChanges[0];
  return {
    id: r.id,
    reference: r.reference,
    status: statusForUser(r.status),
    nextAction: nextAction(r.status),
    planType: r.planType,
    destination: r.destination && {
      id: r.destination.id,
      name: r.destination.name,
      country: r.destination.country,
      scope: r.destination.scope,
      timezone: r.destination.timezone,
    },
    package: r.package && { id: r.package.id, title: r.package.title, places: r.package.places },
    departAt: r.departAt,
    departureCity: r.departureCity,
    nights: r.nights,
    starRating: r.starRating,
    meals: r.meals,
    groupType: r.groupType,
    adults: r.adults,
    children: r.children,
    infants: r.infants,
    rooms: r.rooms,
    specificationMessage: r.specificationMessage,
    basicPrice: r.basicPriceSnapshot === null ? null : money(r.basicPriceSnapshot),
    travellers: r.travellers.map((t) => ({
      id: t.id,
      fullName: t.fullName,
      phone: t.phone,
      age: t.age,
      gender: t.gender,
      isLead: t.isLead,
    })),
    quotation: quotation
      ? {
          version: quotation.version,
          status: quotation.status as QuotationSummaryDto['status'],
          total: money(quotation.total, quotation.currency),
          validUntil: quotation.validUntil,
        }
      : null,
    booking: r.booking && {
      id: r.booking.id,
      reference: r.booking.reference,
      status: r.booking.status,
      paymentStatus: r.booking.paymentStatus,
    },
    dateChange:
      change && r.status === 'date_change_requested'
        ? { note: change.adminNote, proposedDates: change.proposedDates.map(fromDbDate) }
        : null,
    wizardStep: r.wizardStep,
    submittedAt: r.submittedAt,
  };
}

/** Built field by field. Nothing here comes from the user's profile or the travellers' names. */
export function toVendorRequest(r: VendorRequestRow, vendorId: string): VendorRequestDto {
  const invitation = r.vendors[0]!;
  const mine = r.vendorQuotations[0];
  return {
    id: r.id,
    reference: r.reference,
    planType: r.planType!,
    invitationStatus: invitation.status,
    respondBy: invitation.respondBy,
    canQuote:
      ['open_for_quotes', 'quotes_received'].includes(r.status) &&
      !['selected', 'not_selected'].includes(invitation.status) &&
      r.finalQuotations.length === 0,
    destination: {
      id: r.destination!.id,
      name: r.destination!.name,
      country: r.destination!.country,
      timezone: r.destination!.timezone,
    },
    package: r.package && {
      title: r.package.title,
      places: r.package.places,
      itinerary: fitDays(r.package.itinerary as unknown as RichDoc, r.nights!),
      inclusions: r.package.inclusions as unknown as RichDoc,
      exclusions: r.package.exclusions as unknown as RichDoc,
    },
    departAt: r.departAt!,
    departureCity: maskContacts(r.departureCity!).text,
    nights: r.nights!,
    starRating: r.starRating!,
    meals: r.meals,
    groupType: r.groupType!,
    adults: r.adults,
    children: r.children,
    infants: r.infants,
    childAges: r.travellers.filter((t) => t.age < 12).map((t) => t.age),
    rooms: r.rooms,
    requestMessage: r.specificationMessage && maskContacts(r.specificationMessage).text,
    myQuotation: mine ? { version: mine.version, status: mine.status, total: money(mine.total, mine.currency) } : null,
    bookingId: r.booking?.vendorId === vendorId ? r.booking.id : null,
  };
}

export function toAdminRequest(r: AdminRequestRow, history: HistoryEntryDto[] = []): AdminTripRequestDto {
  const final = r.finalQuotations[0];
  return {
    ...toUserRequest(r),
    status: r.status,
    user: { id: r.user.id, displayName: r.user.displayName, phone: r.user.phone ?? '' },
    vendors: r.vendors.map((v) => {
      const q = r.vendorQuotations.find((x) => x.vendorId === v.vendorId);
      return {
        vendorId: v.vendorId,
        companyName: v.vendor.companyName,
        status: v.status,
        respondBy: v.respondBy,
        declineReason: v.declineReason,
        quotation: q
          ? { id: q.id, version: q.version, total: money(q.total, q.currency), submittedAt: q.submittedAt! }
          : null,
      };
    }),
    finalQuotation: final
      ? {
          version: final.version,
          status: final.status,
          total: money(final.total, final.currency),
          sourceVendorQuotationId: final.sourceVendorQuotationId,
          vendorTotal: final.source && money(final.source.total),
          difference: final.source && money(final.total - final.source.total),
          validUntil: final.validUntil,
          userNote: final.userNote,
        }
      : null,
    closedReason: r.closedReason,
    history,
  };
}
