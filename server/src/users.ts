// Nurse accounts, managed in the Cognito user pool. Used by the admin dashboard.
import {
  CognitoIdentityProviderClient, ListUsersCommand, ListUsersInGroupCommand, AdminDisableUserCommand, AdminEnableUserCommand,
  AdminAddUserToGroupCommand, AdminRemoveUserFromGroupCommand, AdminUserGlobalSignOutCommand, AdminDeleteUserCommand,
  type UserType,
} from '@aws-sdk/client-cognito-identity-provider';

export interface UserRow { sub: string; username: string; email: string; status: string; enabled: boolean; created: string; admin: boolean }

export interface Users {
  list(filter?: string, token?: string): Promise<{ users: UserRow[]; next?: string }>;
  setEnabled(username: string, enabled: boolean): Promise<void>;
  setAdmin(username: string, admin: boolean): Promise<void>;
  remove(username: string): Promise<void>;
}

const attr = (u: UserType, n: string) => u.Attributes?.find((a) => a.Name === n)?.Value || '';

export class CognitoUsers implements Users {
  private c = new CognitoIdentityProviderClient({});
  constructor(private pool: string) {}
  async list(filter?: string, token?: string) {
    const [r, admins] = await Promise.all([
      this.c.send(new ListUsersCommand({
        UserPoolId: this.pool, Limit: 50, PaginationToken: token || undefined,
        Filter: filter ? `email ^= "${filter.replace(/["\\]/g, '')}"` : undefined,
      })),
      this.c.send(new ListUsersInGroupCommand({ UserPoolId: this.pool, GroupName: 'admin', Limit: 60 })),
    ]);
    const adminSet = new Set((admins.Users || []).map((u) => u.Username));
    const users = (r.Users || []).map((u) => ({
      sub: attr(u, 'sub'), username: u.Username || '', email: attr(u, 'email'), status: u.UserStatus || '',
      enabled: u.Enabled !== false, created: u.UserCreateDate?.toISOString() || '', admin: adminSet.has(u.Username),
    }));
    return { users, next: r.PaginationToken };
  }
  async setEnabled(username: string, enabled: boolean) {
    if (enabled) await this.c.send(new AdminEnableUserCommand({ UserPoolId: this.pool, Username: username }));
    else {
      await this.c.send(new AdminDisableUserCommand({ UserPoolId: this.pool, Username: username }));
      await this.c.send(new AdminUserGlobalSignOutCommand({ UserPoolId: this.pool, Username: username }));
    }
  }
  async setAdmin(username: string, admin: boolean) {
    const p = { UserPoolId: this.pool, Username: username, GroupName: 'admin' };
    await this.c.send(admin ? new AdminAddUserToGroupCommand(p) : new AdminRemoveUserFromGroupCommand(p));
  }
  async remove(username: string) { await this.c.send(new AdminDeleteUserCommand({ UserPoolId: this.pool, Username: username })); }
}

/** Local development: a few made-up accounts. */
export class FakeUsers implements Users {
  private rows: UserRow[] = [
    { sub: 'dev-admin', username: 'dev-admin', email: 'admin@example.com', status: 'CONFIRMED', enabled: true, created: '2026-12-01T00:00:00.000Z', admin: true },
    { sub: 'dev-nurse', username: 'dev-nurse', email: 'nurse@example.com', status: 'CONFIRMED', enabled: true, created: '2026-12-05T00:00:00.000Z', admin: false },
  ];
  async list(filter?: string) { return { users: this.rows.filter((u) => !filter || u.email.startsWith(filter)) }; }
  async setEnabled(username: string, enabled: boolean) { const u = this.rows.find((r) => r.username === username); if (u) u.enabled = enabled; }
  async setAdmin(username: string, admin: boolean) { const u = this.rows.find((r) => r.username === username); if (u) u.admin = admin; }
  async remove(username: string) { this.rows = this.rows.filter((r) => r.username !== username); }
}
