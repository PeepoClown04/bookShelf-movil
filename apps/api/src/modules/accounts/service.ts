import { BookModel } from "../books/schema.js";
import { ReadingSessionModel } from "../reading-sessions/schema.js";
import { AccountModel } from "./model.js";
import {
  createAccountCredentials,
  hashToken,
  type AccountCredentials,
} from "./identity.js";

export type { AccountCredentials };

export interface AccountSummary {
  accountId: string;
  createdAt: Date;
}

export interface AccountService {
  create(): Promise<AccountCredentials>;
  findByTokenHash(tokenHash: string): Promise<{ accountId: string; createdAt?: Date; deleted?: boolean } | null>;
  describe(accountId: string): Promise<AccountSummary | null>;
  remove(accountId: string): Promise<void>;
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

    async findByTokenHash(
      tokenHash: string,
    ): Promise<{ accountId: string; createdAt?: Date; deleted?: boolean } | null> {
      const doc = await AccountModel.findOne(
        { tokenHash },
        { accountId: 1, createdAt: 1, deletedAt: 1 },
      ).lean();
      if (doc === null) return null;
      return {
        accountId: doc.accountId,
        createdAt: doc.createdAt,
        deleted: doc.deletedAt !== null && doc.deletedAt !== undefined,
      };
    },

    async describe(accountId: string): Promise<AccountSummary | null> {
      const doc = await AccountModel.findOne(
        { accountId, deletedAt: null },
        { accountId: 1, createdAt: 1 },
      ).lean();
      if (doc === null) return null;
      return { accountId: doc.accountId, createdAt: doc.createdAt };
    },

    async remove(accountId: string): Promise<void> {
      // Borrar datos dependientes antes de marcar `deletedAt`: si un deleteMany
      // falla transitoriamente, el cliente aún puede reintentar antes de recibir 401 ACCOUNT_GONE.
      await Promise.all([
        BookModel.deleteMany({ accountId }),
        ReadingSessionModel.deleteMany({ accountId }),
      ]);
      // Se conserva `tokenHash` con `deletedAt` para que futuros usos respondan
      // 401 ACCOUNT_GONE en lugar de 401 UNAUTHORIZED.
      await AccountModel.updateOne(
        { accountId, deletedAt: null },
        { $set: { deletedAt: new Date() } },
      );
    },
  };
}
