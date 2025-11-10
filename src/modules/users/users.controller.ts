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
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UsersService } from './users.service';
import { User } from './entities/users.entity';
import { UserRole, UserStatus } from '../../common/enums/roles.enum';
import { JwtAuthGuard, PermissionsGuard } from '../auth/guards';
import { Permissions } from '../auth/decorators';
import { Permission } from '../../common/enums/permissions.enum';
import { GetUser } from '../auth/decorators';
import type { AuthUser } from '../auth/interfaces/user.interface';
import { CreateUserDto, UpdateUserDto, BulkCreateUserItemDto } from './dto';
import csv from 'csv-parser';
import XLSX from 'xlsx';
import { Readable } from 'stream';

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

  @Get('majors')
  @Permissions(Permission.USERS_READ)
  async findAllMajors() {
    return this.usersService.findAllMajors();
  }

  // Manager-specific endpoints
  @Get('manager/dashboard')
  @Permissions(Permission.MANAGER_DASHBOARD)
  async getManagerDashboard(): Promise<any> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    return (await this.usersService.getManagerDashboard()) as any;
  }

  // Các trang giáo viên/học sinh đã được gỡ khỏi Manager

  // Báo cáo đã được gỡ khỏi Manager

  @Get('profile')
  async getMyProfile(@GetUser() user: AuthUser) {
    return this.usersService.findOne(user.userId);
  }

  @Get('profile/student')
  async getMyStudentProfile(@GetUser() user: AuthUser) {
    const studentProfile = await this.usersService.findStudentProfileByUserId(
      user.userId,
    );
    if (!studentProfile) {
      throw new NotFoundException('Student profile not found');
    }
    return studentProfile;
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @GetUser() currentUser: AuthUser,
  ): Promise<User> {
    // Cho phép user xem chính mình, admin hoặc manager xem tất cả
    // Hoặc có permission USERS_READ
    if (
      currentUser.userId !== +id &&
      currentUser.role !== UserRole.ADMIN &&
      currentUser.role !== UserRole.MANAGER &&
      !currentUser.permissions?.includes(Permission.USERS_READ)
    ) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }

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

  @Post('bulk')
  @Permissions(Permission.USERS_CREATE)
  @UseInterceptors(FileInterceptor('file'))
  async bulkCreate(@UploadedFile() file: Express.Multer.File): Promise<any> {
    console.log(
      'Received file:',
      file
        ? {
            originalname: file.originalname,
            mimetype: file.mimetype,
            size: file.size,
          }
        : 'No file',
    );

    if (!file) {
      console.error('No file received in request');
      throw new BadRequestException('Không có file được upload');
    }

    if (!file.originalname) {
      console.error('File has no originalname:', file);
      throw new BadRequestException('Tên file không hợp lệ');
    }

    if (!file.buffer || file.buffer.length === 0) {
      console.error('File has no buffer or empty buffer:', file);
      throw new BadRequestException('File không có nội dung');
    }

    const fileExtension = file.originalname.split('.').pop()?.toLowerCase();

    if (!fileExtension || !['csv', 'xlsx', 'xls'].includes(fileExtension)) {
      throw new BadRequestException('Chỉ hỗ trợ file CSV và XLSX');
    }

    try {
      let users: Record<string, any>[] = [];

      if (fileExtension === 'csv') {
        users = await this.parseCSV(file.buffer);
      } else if (['xlsx', 'xls'].includes(fileExtension)) {
        users = this.parseXLSX(file.buffer);
      }

      if (users.length === 0) {
        throw new BadRequestException('File không chứa dữ liệu hợp lệ');
      }

      // Validate và chuyển đổi dữ liệu
      const validatedUsers = this.validateAndTransformUsers(users);

      // Bulk create users
      const result = await this.usersService.bulkCreate(validatedUsers);

      return {
        message: `Xử lý hoàn tất: ${result.success} thành công, ${result.failed} thất bại`,
        ...result,
      };
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Lỗi khi xử lý file',
      );
    }
  }

  private async parseCSV(buffer: Buffer): Promise<Record<string, any>[]> {
    return new Promise((resolve, reject) => {
      const results: Record<string, any>[] = [];
      // Sử dụng UTF-8 encoding để xử lý tiếng Việt
      let csvContent = buffer.toString('utf8');

      // Loại bỏ UTF-8 BOM nếu có
      if (csvContent.charCodeAt(0) === 0xfeff) {
        csvContent = csvContent.slice(1);
      }

      const stream = Readable.from(csvContent);

      stream
        .pipe(csv())
        .on('data', (data) => {
          // Kiểm tra xem có phải dòng header không
          const keys = Object.keys(data);
          if (keys.length > 0 && keys[0] && !keys[0].startsWith('\uFEFF')) {
            results.push(data as Record<string, any>);
          }
        })
        .on('end', () => resolve(results))
        .on('error', reject);
    });
  }

  private parseXLSX(buffer: Buffer): Record<string, any>[] {
    const workbook = XLSX.read(buffer, { type: 'buffer', cellText: false });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    // Sử dụng cellText: false để giữ nguyên encoding UTF-8
    const jsonData = XLSX.utils.sheet_to_json(worksheet, {
      raw: false,
      defval: '',
      blankrows: false,
    });
    return jsonData as Record<string, any>[];
  }

  private validateAndTransformUsers(
    rawUsers: Record<string, any>[],
  ): BulkCreateUserItemDto[] {
    return rawUsers
      .filter((user) => {
        // Bỏ qua dòng trống hoặc chỉ có khoảng trắng
        const hasData = Object.values(user).some(
          (value) =>
            value && typeof value === 'string' && value.trim().length > 0,
        );
        return hasData;
      })
      .map((user: Record<string, any>, index: number) => {
        // Ánh xạ tên cột sang các trường mong đợi của chúng ta
        const mappedUser = {
          username: this.cleanValue(
            (user.username as string) ||
              (user['Tên đăng nhập'] as string) ||
              (user['Username'] as string) ||
              '',
          ),
          email: this.cleanValue(
            (user.email as string) ||
              (user['Email'] as string) ||
              (user['email'] as string) ||
              '',
          ),
          password: this.cleanValue(
            (user.password as string) ||
              (user['Mật khẩu'] as string) ||
              (user['Password'] as string) ||
              '123456',
          ),
          firstName: this.cleanValue(
            (user.firstName as string) ||
              (user['Họ'] as string) ||
              (user['First Name'] as string) ||
              (user['first_name'] as string) ||
              '',
          ),
          lastName: this.cleanValue(
            (user.lastName as string) ||
              (user['Tên'] as string) ||
              (user['Last Name'] as string) ||
              (user['last_name'] as string) ||
              '',
          ),
          phone: this.cleanValue(
            (user.phone as string) ||
              (user['Số điện thoại'] as string) ||
              (user['Phone'] as string) ||
              (user['phone'] as string) ||
              '',
          ),
          avatarUrl: this.cleanValue(
            (user.avatarUrl as string) ||
              (user['Avatar'] as string) ||
              (user['avatar_url'] as string) ||
              '',
          ),
          role: this.mapRole(
            this.cleanValue(
              (user.role as string) ||
                (user['Vai trò'] as string) ||
                (user['Role'] as string) ||
                (user['role'] as string) ||
                'student',
            ),
          ),
          majorCode: this.cleanValue(
            (user.majorCode as string) ||
              (user['Mã ngành'] as string) ||
              (user['Major Code'] as string) ||
              (user['major_code'] as string) ||
              (user['Tên ngành'] as string) ||
              (user['Major Name'] as string) ||
              (user['major_name'] as string) ||
              '',
          ),
          studentCode: this.cleanValue(
            (user.studentCode as string) ||
              (user['Mã sinh viên'] as string) ||
              (user['Student Code'] as string) ||
              (user['student_code'] as string) ||
              '',
          ),
        };

        // Validate các trường bắt buộc
        if (!mappedUser.username) {
          throw new BadRequestException(
            `Dòng ${index + 1}: Username không được để trống`,
          );
        }
        if (!mappedUser.email) {
          throw new BadRequestException(
            `Dòng ${index + 1}: Email không được để trống`,
          );
        }
        if (!mappedUser.firstName) {
          throw new BadRequestException(
            `Dòng ${index + 1}: Họ không được để trống`,
          );
        }
        if (!mappedUser.lastName) {
          throw new BadRequestException(
            `Dòng ${index + 1}: Tên không được để trống`,
          );
        }

        return mappedUser;
      });
  }

  private cleanValue(value: string): string {
    if (!value || typeof value !== 'string') return '';
    return value.trim();
  }

  private parseNumber(value: string): number | undefined {
    if (!value || typeof value !== 'string') return undefined;
    const cleaned = value.trim();
    if (!cleaned) return undefined;
    const parsed = parseInt(cleaned, 10);
    return isNaN(parsed) ? undefined : parsed;
  }

  private mapRole(role: string): UserRole {
    const roleMap: { [key: string]: UserRole } = {
      student: UserRole.STUDENT,
      'học sinh': UserRole.STUDENT,
      'sinh viên': UserRole.STUDENT,
      teacher: UserRole.TEACHER,
      'giáo viên': UserRole.TEACHER,
      'giảng viên': UserRole.TEACHER,
      admin: UserRole.ADMIN,
      'quản trị': UserRole.ADMIN,
      administrator: UserRole.ADMIN,
      manager: UserRole.MANAGER,
      'cán bộ quản lý': UserRole.MANAGER,
      'quản lý': UserRole.MANAGER,
    };

    const normalizedRole = role.toLowerCase().trim();
    return roleMap[normalizedRole] || UserRole.STUDENT;
  }

  @Put(':id')
  @Permissions(Permission.USERS_WRITE)
  async update(
    @Param('id') id: string,
    @Body() userData: UpdateUserDto,
    @GetUser() currentUser: AuthUser,
  ): Promise<User> {
    // Cho phép user cập nhật chính mình, admin hoặc manager cập nhật bất kỳ ai
    if (
      currentUser.userId !== +id &&
      currentUser.role !== UserRole.ADMIN &&
      currentUser.role !== UserRole.MANAGER
    ) {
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
