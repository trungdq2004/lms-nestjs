import { UserRole, UserStatus } from '../../users/entities/users.entity';

export interface AuthUser {
  userId: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  status: UserStatus;
}

export interface JwtPayload {
  username: string;
  sub: number;
  role: UserRole;
}
