import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole, UserStatus } from './entities/users.entity';
import * as bcrypt from 'bcryptjs';

type CreateUserData = Partial<User> & { password?: string };
type UpdateUserData = Partial<User> & { password?: string };

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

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

  async create(userData: CreateUserData): Promise<User> {
    if (userData.password) {
      userData.passwordHash = await this.hashPassword(userData.password);
      delete userData.password;
    }
    const user = this.userRepository.create(userData);
    return this.userRepository.save(user);
  }

  async update(id: number, userData: UpdateUserData): Promise<User | null> {
    if (userData.password) {
      userData.passwordHash = await this.hashPassword(userData.password);
      delete userData.password;
    }
    await this.userRepository.update({ userId: id }, userData);
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    const result = await this.userRepository.delete({ userId: id });
    if (result.affected === 0) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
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
