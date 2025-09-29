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
import { User } from './entities/users.entity';
import { UserRole, UserStatus } from '../../common/enums/roles.enum';
import { JwtAuthGuard, PermissionsGuard } from '../auth/guards';
import { Permissions } from '../auth/decorators';
import { Permission } from '../../common/enums/permissions.enum';
import { GetUser } from '../auth/decorators';
import type { AuthUser } from '../auth/interfaces/user.interface';
import { CreateUserDto, UpdateUserDto } from './dto';

@Controller('users')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Permissions(Permission.USERS_READ)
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
  @Permissions(Permission.USERS_READ)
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
  @Permissions(Permission.USERS_CREATE)
  async create(@Body() userData: CreateUserDto): Promise<User> {
    return this.usersService.create(userData);
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() userData: UpdateUserDto,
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
  @Permissions(Permission.USERS_DELETE)
  async remove(@Param('id') id: string): Promise<{ message: string }> {
    await this.usersService.remove(+id);
    return { message: `Người dùng với ID ${id} đã được xóa` };
  }
}
