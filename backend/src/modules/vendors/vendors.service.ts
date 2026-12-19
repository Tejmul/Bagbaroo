import { Inject, Injectable } from '@nestjs/common';
import type { AdminActor, VendorActor } from '../../common/auth/actor.js';
import { requestContext } from '../../common/context/request-context.js';
import { hashToken, randomToken } from '../../common/crypto/crypto.js';
import { Transactions } from '../../common/db/transactions.js';
import { conflict, found, notFound } from '../../common/errors/app-error.js';
import { toPage } from '../../common/pagination/pagination.js';
import { RateLimiter } from '../../common/rate-limit/rate-limiter.js';
import { DAY } from '../../common/time/time.js';
import { ENV, type Env } from '../../config/env.js';
import { EmailProvider } from '../../integrations/email/email.provider.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthService } from '../auth/auth.service.js';
import { SessionService } from '../auth/session.service.js';
import { Notifier } from '../notifications/notifier.js';
import type {
  AdminVendorDto,
  AdminVendorListDto,
  InviteVendorDto,
  PartnerApplicationBody,
  PartnerApplicationDto,
  UpdateVendorProfileDto,
  VendorInvitationDto,
  VendorProfileDto,
  VendorsQuery,
} from './vendors.dto.js';
import { VendorsRepository, type AdminVendorRow, type VendorRow } from './vendors.repository.js';

const toProfile = (v: VendorRow): VendorProfileDto => ({
  id: v.id,
  email: v.profile.email ?? '',
  companyName: v.companyName,
  contactPerson: v.contactPerson,
  contactPhone: v.contactPhone,
  status: v.status,
  destinations: v.destinations.map((d) => ({ id: d.destination.id, name: d.destination.name })),
});
const toAdminVendor = (v: AdminVendorRow): AdminVendorDto => ({
  ...toProfile(v),
  joinedAt: v.createdAt,
  record: {
    invited: v.invitations.length,
    quoted: v.invitations.filter((i) => ['quoted', 'selected', 'not_selected'].includes(i.status)).length,
    won: v.invitations.filter((i) => i.status === 'selected').length,
  },
});

@Injectable()
export class VendorsService {
  constructor(
    private readonly repo: VendorsRepository,
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly limiter: RateLimiter,
    private readonly notifier: Notifier,
    private readonly email: EmailProvider,
    private readonly audit: AuditService,
    private readonly tx: Transactions,
    @Inject(ENV) private readonly env: Env,
  ) {}

  profile = async (actor: VendorActor): Promise<VendorProfileDto> => toProfile(found(await this.repo.findSelf(actor)));
  async updateProfile(actor: VendorActor, body: UpdateVendorProfileDto): Promise<VendorProfileDto> {
    const row = await this.repo.updateSelf(actor, body);
    await this.audit.record(actor, 'vendor.updated', 'vendor', actor.vendorId, {
      after: { companyName: body.companyName, contactPerson: body.contactPerson },
    });
    return toProfile(row);
  }

  async apply({ botToken, destinations, ...body }: PartnerApplicationBody) {
    await this.auth.assertHuman(botToken);
    await this.limiter.hit(`apply:${requestContext.get().ip}`, { max: 3, seconds: 86_400 });
    const id = await this.repo.createApplication({ ...body, destinationsText: destinations });
    await this.notifier.partnerApplied(id);
  }

  // ── admin ─────────────────────────────────────────────────────────

  list = async (actor: AdminActor, q: VendorsQuery): Promise<AdminVendorListDto> =>
    toPage(await this.repo.adminList(actor, q), q, toAdminVendor);
  get = async (actor: AdminActor, id: string): Promise<AdminVendorDto> =>
    toAdminVendor(found(await this.repo.adminFind(actor, id)));

  approve = (actor: AdminActor, id: string) => this.move(actor, id, ['pending'], 'active', 'vendor.approved');
  reactivate = (actor: AdminActor, id: string) => this.move(actor, id, ['suspended'], 'active', 'vendor.reactivated');
  async suspend(actor: AdminActor, id: string) {
    const vendor = await this.move(actor, id, ['active', 'pending'], 'suspended', 'vendor.suspended');
    const row = found(await this.repo.adminFind(actor, id));
    await this.sessions.endAll(row.profileId);
    return vendor;
  }
  private async move(
    actor: AdminActor,
    id: string,
    from: ('pending' | 'active' | 'suspended')[],
    to: 'active' | 'suspended',
    action: string,
  ) {
    found(await this.repo.adminFind(actor, id));
    if (await this.repo.adminSetStatus(actor, id, from, to)) await this.audit.record(actor, action, 'vendor', id);
    const vendor = await this.get(actor, id);
    if (vendor.status !== to) throw conflict('This vendor has already changed.');
    return vendor;
  }

  setDestinations(actor: AdminActor, id: string, destinationIds: string[]): Promise<AdminVendorDto> {
    return this.tx.run(async () => {
      found(await this.repo.adminFind(actor, id));
      await this.repo.adminSetDestinations(actor, id, destinationIds);
      await this.audit.record(actor, 'vendor.destinations', 'vendor', id, { after: { destinationIds } });
      return this.get(actor, id);
    });
  }

  async invitations(actor: AdminActor): Promise<VendorInvitationDto[]> {
    return (await this.repo.adminInvitations(actor)).map((i) => ({
      id: i.id,
      email: i.email,
      destinationIds: i.destinationIds,
      expiresAt: i.expiresAt,
      expired: i.expiresAt < new Date(),
      createdAt: i.createdAt,
    }));
  }

  invite(actor: AdminActor, { email, destinationIds }: InviteVendorDto): Promise<void> {
    return this.tx.run(async () => {
      if (await this.repo.emailTaken(actor, email))
        throw conflict('This email already has an account.', 'CONFLICT_STATE', {
          email: 'This email already has an account.',
        });
      const token = randomToken();
      const invitation = await this.repo.adminCreateInvitation(actor, {
        email,
        destinationIds,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 3 * DAY),
      });
      await this.audit.record(actor, 'vendor.invited', 'vendor_invitation', invitation.id, { after: { email } });
      // The token sits after the #, which browsers never send to a server.
      await this.tx.afterCommit(() =>
        this.email.send({
          to: email,
          subject: `${this.env.BUSINESS_NAME} has invited you as a partner`,
          lines: [
            `${this.env.BUSINESS_NAME} would like to work with you.`,
            'Create your account within 3 days to start receiving trip requests.',
          ],
          button: { label: 'Create account', url: `${this.env.FRONTEND_ORIGINS[0]}/vendor/invitation#token=${token}` },
        }),
      );
    });
  }
  async resend(actor: AdminActor, id: string) {
    const invitation = found(await this.repo.adminInvitation(actor, id));
    await this.invite(actor, { email: invitation.email, destinationIds: invitation.destinationIds });
  }
  async withdraw(actor: AdminActor, id: string) {
    if (!(await this.repo.adminDeleteInvitation(actor, id))) throw notFound();
    await this.audit.record(actor, 'vendor.invitation_withdrawn', 'vendor_invitation', id);
  }

  async applications(actor: AdminActor, status?: 'new' | 'approved' | 'rejected'): Promise<PartnerApplicationDto[]> {
    return (await this.repo.adminApplications(actor, status)).map((a) => ({
      id: a.id,
      companyName: a.companyName,
      contactPerson: a.contactPerson,
      email: a.email,
      phone: a.phone,
      destinations: a.destinationsText,
      message: a.message,
      status: a.status,
      createdAt: a.createdAt,
    }));
  }
  settle(
    actor: AdminActor,
    id: string,
    decision: 'approved' | 'rejected',
    destinationIds: string[] = [],
  ): Promise<void> {
    return this.tx.run(async () => {
      const application = found(await this.repo.adminApplication(actor, id));
      if (!(await this.repo.adminSettleApplication(actor, id, decision))) {
        if (application.status === decision) return;
        throw conflict('This application has already been answered.');
      }
      await this.audit.record(actor, `application.${decision}`, 'partner_application', id);
      if (decision === 'approved') await this.invite(actor, { email: application.email, destinationIds });
    });
  }
}
