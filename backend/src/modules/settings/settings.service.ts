import { Injectable } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { Transactions } from '../../common/db/transactions.js';
import { emptyDoc, type RichDoc } from '../../common/rich-text/rich-text.js';
import { AuditService } from '../audit/audit.service.js';
import type { PolicyDto, PolicyKind, SettingsDto, UpdateSettingsDto } from './settings.dto.js';
import { SettingsRepository } from './settings.repository.js';

const DEFAULTS: SettingsDto = {
  quoteDeadlineHours: 24,
  quotationValidityHours: 48,
  minimumNoticeHours: 72,
  holdRequestsForApproval: false,
};
const COLUMN: Record<keyof SettingsDto, string> = {
  quoteDeadlineHours: 'quote_deadline_hours',
  quotationValidityHours: 'quotation_validity_hours',
  minimumNoticeHours: 'minimum_notice_hours',
  holdRequestsForApproval: 'hold_requests_for_approval',
};
const KEYS = Object.keys(DEFAULTS) as (keyof SettingsDto)[];
const policyKey = (kind: PolicyKind) => `policy_${kind}`;

@Injectable()
export class SettingsService {
  constructor(
    private readonly repo: SettingsRepository,
    private readonly audit: AuditService,
    private readonly tx: Transactions,
  ) {}

  async get(): Promise<SettingsDto> {
    const rows = new Map((await this.repo.all(Object.values(COLUMN))).map((r) => [r.key, r.value]));
    return Object.fromEntries(KEYS.map((k) => [k, rows.get(COLUMN[k]) ?? DEFAULTS[k]])) as unknown as SettingsDto;
  }

  update(actor: AdminActor, changes: UpdateSettingsDto): Promise<SettingsDto> {
    return this.tx.run(async () => {
      const before = await this.get();
      for (const key of KEYS)
        if (changes[key] !== undefined) await this.repo.adminPut(actor, COLUMN[key], changes[key]);
      const after = await this.get();
      await this.audit.record(actor, 'settings.updated', 'settings', null, { before, after });
      return after;
    });
  }

  async policy(kind: PolicyKind): Promise<PolicyDto & { doc: RichDoc }> {
    const [row] = await this.repo.all([policyKey(kind)]);
    return { kind, doc: (row?.value as unknown as RichDoc) ?? emptyDoc(), updatedAt: row?.updatedAt ?? null };
  }

  updatePolicy(actor: AdminActor, kind: PolicyKind, doc: unknown): Promise<PolicyDto> {
    return this.tx.run(async () => {
      await this.repo.adminPut(actor, policyKey(kind), doc);
      await this.audit.record(actor, 'policy.updated', 'settings', null, { after: { kind } });
      return this.policy(kind);
    });
  }
}
