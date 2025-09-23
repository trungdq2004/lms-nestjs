import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { User, UserRole, UserStatus } from './entities/users.entity';
import { JwtAuthGuard } from '../auth/guards';
import { Roles } from '../auth/decorators';
import { RolesGuard } from '../auth/guards';
import { GetUser } from '../auth/decorators';
import type { AuthUser } from '../auth/interfaces/user.interface';

type CreateUserData = Partial<User> & { password?: string };
type UpdateUserData = Partial<User> & { password?: string };

@Controller('users')
@UseGuards(JwtAuthGuard) // Bảo vệ tất cả routes
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles(UserRole.ADMIN)
  @UseGuards(RolesGuard)
  async findAll(
    @Query('role') role?: UserRole,
    @Query('status') status?: UserStatus,
  ): Promise<User[]> {
    if (role) {
      return this.usersService.findByRole(role);
    }
    if (status) {
      return this.usersService.findByStatus(status);
    }
    return this.usersService.findAll();
  }

  @Get('stats')
  @Roles(UserRole.ADMIN)
  @UseGuards(RolesGuard)
  async getStats() {
    return this.usersService.getStats();
  }

  @Get('profile')
  async getMyProfile(@GetUser() user: AuthUser) {
    return this.usersService.findOne(user.userId);
  }

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<User> {
    const user = await this.usersService.findOne(+id);
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @UseGuards(RolesGuard)
  async create(@Body() userData: CreateUserData): Promise<User> {
    return this.usersService.create(userData);
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() userData: UpdateUserData,
    @GetUser() currentUser: AuthUser,
  ): Promise<User> {
    // Chỉ cho phép user cập nhật chính mình hoặc admin cập nhật bất kỳ ai
    if (currentUser.userId !== +id && currentUser.role !== UserRole.ADMIN) {
      throw new NotFoundException('You can only update your own profile');
    }

    const user = await this.usersService.update(+id, userData);
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @UseGuards(RolesGuard)
  async remove(@Param('id') id: string): Promise<{ message: string }> {
    await this.usersService.remove(+id);
    return { message: `Người dùng với ID ${id} đã được xóa` };
  }
}
