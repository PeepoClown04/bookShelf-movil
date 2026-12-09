import { AccountModel } from "./model.js";
import {
  createAccountCredentials,
  hashToken,
  type AccountCredentials,
} from "./identity.js";

export type { AccountCredentials };

/** Lo que `GET /accounts/me` muestra de la cuenta. */
export interface AccountSummary {
  accountId: string;
  createdAt: Date;
}

export interface AccountService {
  create(): Promise<AccountCredentials>;
  findByTokenHash(tokenHash: string): Promise<{ accountId: string } | null>;
  describe(accountId: string): Promise<AccountSummary | null>;
}

export function createAccountService(): AccountService {
  return {
    async create(): Promise<AccountCredentials> {
      const { accountId, token } = createAccountCredentials();

      await AccountModel.create({
        accountId,
        tokenHash: hashToken(token),
        createdAt: new Date(),
      });

      return { accountId, token };
    },

    async findByTokenHash(tokenHash: string): Promise<{ accountId: string } | null> {
      const doc = await AccountModel.findOne({ tokenHash }, { accountId: 1 }).lean();
      return doc === null ? null : { accountId: doc.accountId };
    },

    async describe(accountId: string): Promise<AccountSummary | null> {
      const doc = await AccountModel.findOne({ accountId }, { accountId: 1, createdAt: 1 }).lean();
      if (doc === null) return null;
      return { accountId: doc.accountId, createdAt: doc.createdAt };
    },
  };
}
