import { UserRole, UserStatus } from '../../../common/enums/roles.enum';
import { Permission } from '../../../common/enums/permissions.enum';

export interface AuthUser {
  userId: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  status: UserStatus;
  permissions: Permission[];
}

export interface JwtPayload {
  username: string;
  sub: number;
  role: UserRole;
  permissions: Permission[];
}
