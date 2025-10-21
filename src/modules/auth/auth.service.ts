import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import { UserRole, UserStatus } from '../../common/enums/roles.enum';
import { Permission } from '../../common/enums/permissions.enum';
import {
  LoginDto,
  UpdateProfileDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  ResetPasswordDto,
} from './dto';
import { AuthUser, JwtPayload } from './interfaces/user.interface';
import { EmailService } from './services/email.service';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private emailService: EmailService,
  ) {}

  // Cooldown resend email 50s, độc lập với thời hạn token 5 phút
  private readonly forgotPasswordCooldownMs = 50 * 1000;
  private readonly lastForgotEmailSentAtByEmail = new Map<string, number>();

  private getPermissionsByRole(role: UserRole): Permission[] {
    switch (role) {
      case UserRole.STUDENT:
        return [
          Permission.STUDENT_COURSES,
          Permission.STUDENT_ASSIGNMENTS,
          Permission.STUDENT_GRADES,
          Permission.STUDENT_PROFILE,
          Permission.STUDENT_DASHBOARD,
        ];
      case UserRole.TEACHER:
        return [
          Permission.TEACHER_COURSES,
          Permission.TEACHER_STUDENTS,
          Permission.TEACHER_ASSIGNMENTS,
          Permission.TEACHER_GRADES,
          Permission.TEACHER_PROFILE,
          Permission.TEACHER_DASHBOARD,
        ];
      case UserRole.ADMIN:
        return [
          Permission.ADMIN_DASHBOARD,
          Permission.ADMIN_USERS,
          Permission.ADMIN_COURSES,
          Permission.ADMIN_REPORTS,
          Permission.ADMIN_SETTINGS,
          Permission.ADMIN_PROFILE,
          Permission.USERS_READ,
          Permission.USERS_WRITE,
          Permission.USERS_DELETE,
          Permission.USERS_CREATE,
        ];
      case UserRole.MANAGER:
        return [
          Permission.MANAGER_DASHBOARD,
          Permission.MANAGER_COURSES,
          // Đã gỡ trang giáo viên/học sinh/báo cáo khỏi Manager
          Permission.MANAGER_SCHEDULE,
          Permission.MANAGER_PROFILE,
          Permission.USERS_READ,
          Permission.USERS_WRITE,
        ];
      default:
        return [];
    }
  }

  async validateUser(
    username: string,
    password: string,
  ): Promise<{ user: AuthUser | null; error: string | null }> {
    const user = await this.usersService.findByUsername(username);

    // Kiểm tra username có tồn tại không
    if (!user) {
      return { user: null, error: 'Tên đăng nhập không tồn tại' };
    }

    // Kiểm tra password
    const isPasswordValid = await this.usersService.validatePassword(
      password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      return { user: null, error: 'Mật khẩu không đúng' };
    }

    // Kiểm tra trạng thái tài khoản
    if (user.status !== UserStatus.ACTIVE) {
      return { user: null, error: 'Tài khoản đã bị vô hiệu hóa' };
    }

    // Luôn đảm bảo quyền hiệu lực là hợp nhất giữa quyền trong DB và quyền theo vai trò
    const rolePermissions = this.getPermissionsByRole(user.role);
    const effectivePermissions = Array.from(
      new Set([...(user.permissions || []), ...rolePermissions]),
    );

    return {
      user: {
        userId: user.userId,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        status: user.status,
        permissions: effectivePermissions,
      },
      error: null,
    };
  }

  async login(loginDto: LoginDto) {
    const validation = await this.validateUser(
      loginDto.username,
      loginDto.password,
    );

    if (validation.error) {
      throw new UnauthorizedException(validation.error);
    }

    const user = validation.user!;

    // Ghi nhận thời điểm đăng nhập gần nhất
    await this.usersService.update(user.userId, { lastLogin: new Date() });

    // Luôn hợp nhất quyền theo vai trò vào token (đề phòng DB chưa cập nhật)
    const rolePermissions = this.getPermissionsByRole(user.role);
    const effectivePermissions = Array.from(
      new Set([...(user.permissions || []), ...rolePermissions]),
    );

    const payload: JwtPayload = {
      username: user.username,
      sub: user.userId,
      role: user.role,
      permissions: effectivePermissions,
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: {
        userId: user.userId,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        status: user.status,
        permissions: effectivePermissions,
      },
    };
  }

  async getProfile(userId: number) {
    const user = await this.usersService.findOne(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return {
      userId: user.userId,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
      permissions: user.permissions || this.getPermissionsByRole(user.role),
    } as AuthUser;
  }

  async updateProfile(userId: number, updateProfileDto: UpdateProfileDto) {
    const user = await this.usersService.update(userId, updateProfileDto);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return {
      userId: user.userId,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
    };
  }

  async changePassword(userId: number, changePasswordDto: ChangePasswordDto) {
    // Kiểm tra mật khẩu hiện tại (cần passwordHash)
    const user = await this.usersService.findOneWithPassword(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const isCurrentPasswordValid = await this.usersService.validatePassword(
      changePasswordDto.currentPassword,
      user.passwordHash,
    );

    if (!isCurrentPasswordValid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    // Kiểm tra mật khẩu mới và xác nhận mật khẩu
    if (changePasswordDto.newPassword !== changePasswordDto.confirmPassword) {
      throw new UnauthorizedException(
        'New password and confirm password do not match',
      );
    }

    // Cập nhật mật khẩu mới
    const hashedPassword = await this.usersService.hashPassword(
      changePasswordDto.newPassword,
    );
    await this.usersService.update(userId, { passwordHash: hashedPassword });

    return { message: 'Mật khẩu đã được thay đổi thành công' };
  }

  // Tạo admin
  async createAdmin(
    createAdminDto: {
      username: string;
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      phone?: string;
      avatarUrl?: string;
      role: UserRole;
    },
    createdBy: number,
  ) {
    // Kiểm tra username đã tồn tại
    const existingUser = await this.usersService.findByUsername(
      createAdminDto.username,
    );
    if (existingUser) {
      throw new ConflictException('Username already exists');
    }

    // Kiểm tra email đã tồn tại
    const existingEmail = await this.usersService.findByEmail(
      createAdminDto.email,
    );
    if (existingEmail) {
      throw new ConflictException('Email already exists');
    }

    // Ghi log audit khi tạo admin
    console.log(`[AUDIT] Admin created by user ${createdBy}:`, {
      newAdminUsername: createAdminDto.username,
      newAdminRole: createAdminDto.role,
      timestamp: new Date().toISOString(),
    });

    // Tạo user với dữ liệu từ DTO
    const user = await this.usersService.create({
      username: createAdminDto.username,
      email: createAdminDto.email,
      password: createAdminDto.password,
      firstName: createAdminDto.firstName,
      lastName: createAdminDto.lastName,
      phone: createAdminDto.phone,
      avatarUrl: createAdminDto.avatarUrl,
      role: createAdminDto.role,
    });

    return {
      userId: user.userId,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
    };
  }

  async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
    const { email } = forgotPasswordDto;

    // Tìm user theo email
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new NotFoundException('Email không tồn tại');
    }

    // Chặn gửi lại email trong vòng 50 giây kể từ lần gửi gần nhất
    const lastSentAt = this.lastForgotEmailSentAtByEmail.get(email) || 0;
    const nowMs = Date.now();
    const diffMs = nowMs - lastSentAt;
    if (diffMs < this.forgotPasswordCooldownMs) {
      const remainingSec = Math.ceil(
        (this.forgotPasswordCooldownMs - diffMs) / 1000,
      );
      throw new BadRequestException(
        `Bạn đã yêu cầu trước đó. Vui lòng thử lại sau ${remainingSec}s`,
      );
    }

    // Luôn tạo token mới mỗi lần gửi lại (sau cooldown) và vô hiệu hóa token cũ
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
    await this.usersService.update(user.userId, {
      resetPasswordToken: resetToken,
      resetPasswordExpires: resetTokenExpiry,
    });

    // Gửi email reset password
    try {
      await this.emailService.sendPasswordResetEmail(email, resetToken);
      this.lastForgotEmailSentAtByEmail.set(email, nowMs);
    } catch {
      // Nếu gửi email thất bại, xóa token đã tạo
      // Xóa token vừa tạo nếu gửi email thất bại
      await this.usersService.update(user.userId, {
        resetPasswordToken: undefined,
        resetPasswordExpires: undefined,
      });
      throw new BadRequestException(
        'Gửi email reset thất bại. Vui lòng thử lại.',
      );
    }

    return {
      message: 'Nếu email tồn tại, liên kết đặt lại mật khẩu đã được gửi',
    };
  }

  async resetPassword(resetPasswordDto: ResetPasswordDto) {
    const { token, newPassword, confirmPassword } = resetPasswordDto;

    // Kiểm tra mật khẩu mới và xác nhận mật khẩu
    if (newPassword !== confirmPassword) {
      throw new BadRequestException(
        'Mật khẩu mới và xác nhận mật khẩu không khớp',
      );
    }

    // Tìm user theo reset token
    const user = await this.usersService.findByResetToken(token);
    if (!user) {
      throw new NotFoundException('Mã reset không hợp lệ hoặc đã hết hạn');
    }

    // Kiểm tra token có hết hạn không
    if (user.resetPasswordExpires < new Date()) {
      throw new BadRequestException('Mã reset đã hết hạn');
    }

    // Hash mật khẩu mới
    const hashedPassword = await this.usersService.hashPassword(newPassword);

    // Cập nhật mật khẩu và xóa reset token
    await this.usersService.update(user.userId, {
      passwordHash: hashedPassword,
      resetPasswordToken: undefined,
      resetPasswordExpires: undefined,
    });

    return { message: 'Mật khẩu đã được đặt lại thành công' };
  }
}
