import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/users.entity';
import { UserRole, UserStatus } from '../../common/enums/roles.enum';
import { Permission } from '../../common/enums/permissions.enum';
import {
  CreateUserDto,
  UpdateUserDto,
  BulkCreateUserItemDto,
  BulkUploadResult,
} from './dto';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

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
      default:
        return [];
    }
  }

  async findAll(): Promise<User[]> {
    return this.userRepository.find({
      select: [
        'userId',
        'username',
        'email',
        'firstName',
        'lastName',
        'phone',
        'avatarUrl',
        'role',
        'status',
        'createdAt',
        'updatedAt',
        'lastLogin',
      ],
    });
  }

  async findOne(id: number): Promise<User | null> {
    return this.userRepository.findOne({
      where: { userId: id },
      select: [
        'userId',
        'username',
        'email',
        'firstName',
        'lastName',
        'phone',
        'avatarUrl',
        'role',
        'status',
        'createdAt',
        'updatedAt',
        'lastLogin',
      ],
    });
  }

  async findOneWithPassword(id: number): Promise<User | null> {
    return this.userRepository.findOne({
      where: { userId: id },
      select: [
        'userId',
        'username',
        'email',
        'passwordHash',
        'firstName',
        'lastName',
        'phone',
        'avatarUrl',
        'role',
        'status',
        'createdAt',
        'updatedAt',
        'lastLogin',
      ],
    });
  }

  async findByRole(role: UserRole): Promise<User[]> {
    return this.userRepository.find({
      where: { role },
      select: [
        'userId',
        'username',
        'email',
        'firstName',
        'lastName',
        'phone',
        'avatarUrl',
        'role',
        'status',
        'createdAt',
        'updatedAt',
        'lastLogin',
      ],
    });
  }

  async findByStatus(status: UserStatus): Promise<User[]> {
    return this.userRepository.find({
      where: { status },
      select: [
        'userId',
        'username',
        'email',
        'firstName',
        'lastName',
        'phone',
        'avatarUrl',
        'role',
        'status',
        'createdAt',
        'updatedAt',
        'lastLogin',
      ],
    });
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { username },
      select: [
        'userId',
        'username',
        'email',
        'passwordHash',
        'firstName',
        'lastName',
        'role',
        'status',
      ],
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email },
      select: [
        'userId',
        'username',
        'email',
        'firstName',
        'lastName',
        'role',
        'status',
        'resetPasswordToken',
        'resetPasswordExpires',
      ],
    });
  }

  async findByResetToken(token: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { resetPasswordToken: token },
      select: [
        'userId',
        'username',
        'email',
        'firstName',
        'lastName',
        'role',
        'status',
        'resetPasswordToken',
        'resetPasswordExpires',
      ],
    });
  }

  async validatePassword(
    plainPassword: string,
    hashedPassword: string,
  ): Promise<boolean> {
    return bcrypt.compare(plainPassword, hashedPassword);
  }

  async hashPassword(password: string): Promise<string> {
    const saltRounds = 10;
    return bcrypt.hash(password, saltRounds);
  }

  async create(userData: CreateUserDto): Promise<User> {
    const { password, ...userDataWithoutPassword } = userData;
    const userDataWithHash: Partial<User> = { ...userDataWithoutPassword };

    if (password) {
      userDataWithHash.passwordHash = await this.hashPassword(password);
    }

    // Assign permissions based on role
    userDataWithHash.permissions = this.getPermissionsByRole(userData.role);

    const user = this.userRepository.create(userDataWithHash);
    return this.userRepository.save(user);
  }

  async update(id: number, userData: UpdateUserDto): Promise<User | null> {
    const { password, ...userDataWithoutPassword } = userData;
    const userDataWithHash: Partial<User> = { ...userDataWithoutPassword };

    if (password) {
      userDataWithHash.passwordHash = await this.hashPassword(password);
    }

    await this.userRepository.update({ userId: id }, userDataWithHash);
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    // DB sẽ tự động xóa enrollments nhờ CASCADE DELETE
    const result = await this.userRepository.delete({ userId: id });
    if (result.affected === 0) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
  }

  // Bulk create users
  async bulkCreate(users: BulkCreateUserItemDto[]): Promise<BulkUploadResult> {
    const result: BulkUploadResult = {
      success: 0,
      failed: 0,
      errors: [],
    };

    for (let i = 0; i < users.length; i++) {
      const userData = users[i];
      try {
        // Check if username already exists
        const existingUserByUsername = await this.findByUsername(
          userData.username,
        );
        if (existingUserByUsername) {
          result.failed++;
          result.errors.push({
            row: i + 1,
            username: userData.username,
            error: 'Username đã tồn tại',
          });
          continue;
        }

        // Check if email already exists
        const existingUserByEmail = await this.findByEmail(userData.email);
        if (existingUserByEmail) {
          result.failed++;
          result.errors.push({
            row: i + 1,
            username: userData.username,
            error: 'Email đã tồn tại',
          });
          continue;
        }

        // Create user
        await this.create(userData);
        result.success++;
      } catch (error) {
        result.failed++;
        result.errors.push({
          row: i + 1,
          username: userData.username,
          error: error instanceof Error ? error.message : 'Lỗi không xác định',
        });
      }
    }

    return result;
  }

  // Thống kê users
  async getStats() {
    const totalUsers = await this.userRepository.count();
    const activeUsers = await this.userRepository.count({
      where: { status: UserStatus.ACTIVE },
    });
    const students = await this.userRepository.count({
      where: { role: UserRole.STUDENT },
    });
    const teachers = await this.userRepository.count({
      where: { role: UserRole.TEACHER },
    });
    const admins = await this.userRepository.count({
      where: { role: UserRole.ADMIN },
    });

    return {
      totalUsers,
      activeUsers,
      students,
      teachers,
      admins,
    };
  }
}
