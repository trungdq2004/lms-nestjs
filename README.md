# LMS Backend (lms-be)

Hệ thống quản lý học tập (Learning Management System) - Backend được xây dựng bằng NestJS với TypeScript và PostgreSQL.

## 🚀 Tính năng chính

- **Xác thực và phân quyền**: JWT authentication với role-based access control
- **Quản lý người dùng**: CRUD operations cho users với các vai trò khác nhau
- **Quản lý khóa học**: Tạo, chỉnh sửa, xem khóa học và danh mục
- **Quản lý đăng ký**: Học sinh đăng ký khóa học
- **Upload file**: Hỗ trợ upload CSV/XLSX để import dữ liệu hàng loạt
- **Email service**: Gửi email quên mật khẩu và thông báo
- **API RESTful**: RESTful API với validation và error handling

## 🛠️ Công nghệ sử dụng

- **Framework**: NestJS 11.0.1
- **Language**: TypeScript 5.7.3
- **Database**: PostgreSQL với TypeORM
- **Authentication**: JWT với Passport
- **Validation**: class-validator & class-transformer
- **File Upload**: Multer
- **Email**: Nodemailer
- **Testing**: Jest
- **Linting**: ESLint + Prettier

## 📋 Yêu cầu hệ thống

- Node.js >= 18.0.0
- npm >= 8.0.0 hoặc yarn >= 1.22.0
- PostgreSQL >= 12.0
- Redis (tùy chọn, cho caching)

## 🚀 Cài đặt và chạy dự án

### 1. Clone repository

```bash
git clone <repository-url>
cd lms/lms-be
```

### 2. Cài đặt dependencies

```bash
npm install
# hoặc
yarn install
```

### 3. Cấu hình môi trường

#### Tạo file cấu hình môi trường

Sao chép file `.env.example` thành `.env`:

```bash
cp .env.example .env
```

Hoặc tạo file `.env` mới với nội dung giống file `.env.example`

#### Chỉnh sửa cấu hình

Mở file `.env` và cập nhật các giá trị phù hợp với môi trường của bạn

**Lưu ý quan trọng:**

- File `.env` sẽ không được commit vào Git (đã có trong `.gitignore`)
- File `.env.example` chứa template cấu hình mẫu và được commit vào Git
- **Port Backend và Frontend phải khác nhau** để tránh xung đột:
  - Backend (lms-be): PORT=3001 (hoặc port khác)
  - Frontend (lms-fe): mặc định chạy trên port 3000
- Đảm bảo PostgreSQL đang chạy và database đã được tạo
- JWT_SECRET nên là chuỗi ngẫu nhiên mạnh mẽ

**Tạo JWT_SECRET bằng câu lệnh:**

````bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"


### 4. Cài đặt PostgreSQL

#### Tải và cài đặt PostgreSQL

**Windows:**

1. Truy cập [PostgreSQL Downloads](https://www.postgresql.org/download/windows/)
2. Tải PostgreSQL Installer
3. Chạy installer và làm theo hướng dẫn
4. Ghi nhớ mật khẩu cho user `postgres`

#### Tạo database và user

Sau khi cài đặt PostgreSQL, tạo database và user cho dự án bằng pgAdmin 4:

1. Mở pgAdmin 4
2. Kết nối đến PostgreSQL server (localhost)
3. Chuột phải vào "Databases" → "Create" → "Database..."
4. Nhập tên database: `lms_system`
5. Save

#### Chạy file SQL schema

Sau khi tạo database, chạy file SQL để tạo schema và dữ liệu mẫu bằng pgAdmin 4:

1. Mở pgAdmin 4 và kết nối đến database `lms_system`
2. Chuột phải vào database `lms_system` → "Query Tool"
3. Mở file `lms-db.sql` trong Query Tool
4. Nhấn F5 hoặc click "Execute" để chạy script
5. Kiểm tra kết quả trong tab "Messages"

**Lưu ý:** File `lms-db.sql` chứa schema đầy đủ và dữ liệu mẫu, bao gồm:

- Các bảng: users, courses, lessons, enrollments, etc.
- Dữ liệu mẫu: admin, teacher, student accounts (password: 123456)
- Functions và triggers tự động

### 5. Chạy dự án

#### Development mode

```bash
npm run start:dev
# hoặc
yarn start:dev
````

API sẽ chạy tại: http://localhost:${PORT} (mặc định là 3000 nếu không cấu hình PORT trong .env)

#### Production build

```bash
# Build dự án
npm run build
# hoặc
yarn build

# Chạy production
npm run start:prod
# hoặc
yarn start:prod
```

### 6. Testing

```bash
# Unit tests
npm run test
# hoặc
yarn test

# E2E tests
npm run test:e2e
# hoặc
yarn test:e2e

# Test coverage
npm run test:cov
# hoặc
yarn test:cov
```

### 7. Linting và Formatting

```bash
npm run lint
# hoặc
yarn lint

npm run format
# hoặc
yarn format
```

## 📁 Cấu trúc dự án

```
src/
├── app.controller.ts          # Root controller
├── app.module.ts              # Root module
├── app.service.ts             # Root service
├── main.ts                    # Application entry point
├── common/                    # Shared utilities
│   └── enums/                 # Enums
│       ├── roles.enum.ts      # User roles và status
│       └── permissions.enum.ts # Permissions
└── modules/                   # Feature modules
    ├── auth/                  # Authentication module
    │   ├── auth.controller.ts # Auth endpoints
    │   ├── auth.service.ts    # Auth business logic
    │   ├── auth.module.ts     # Auth module
    │   ├── decorators/        # Custom decorators
    │   │   ├── get-user.decorator.ts
    │   │   ├── roles.decorator.ts
    │   │   └── permissions.decorator.ts
    │   ├── dto/               # Data Transfer Objects
    │   │   ├── login.dto.ts
    │   │   ├── change-password.dto.ts
    │   │   └── ...
    │   ├── guards/             # Auth guards
    │   │   ├── jwt-auth.guard.ts
    │   │   ├── roles.guard.ts
    │   │   └── permissions.guard.ts
    │   ├── strategies/         # Passport strategies
    │   │   └── jwt.strategy.ts
    │   ├── services/           # Additional services
    │   │   └── email.service.ts
    │   └── interfaces/         # TypeScript interfaces
    │       └── user.interface.ts
    ├── users/                  # Users module
    │   ├── users.controller.ts
    │   ├── users.service.ts
    │   ├── users.module.ts
    │   ├── dto/                # User DTOs
    │   └── entities/           # User entities
    │       └── users.entity.ts
    ├── courses/                # Courses module
    │   ├── courses.controller.ts
    │   ├── courses.service.ts
    │   ├── categories.controller.ts
    │   ├── categories.service.ts
    │   ├── courses.module.ts
    │   ├── dto/                # Course DTOs
    │   └── entities/           # Course entities
    │       ├── course.entity.ts
    │       ├── category.entity.ts
    │       └── enrollment.entity.ts
    └── roles/                   # Roles module
        ├── roles.controller.ts
        └── roles.module.ts
```

## 🔐 Xác thực và phân quyền

### Vai trò người dùng

- **ADMIN**: Quản lý toàn bộ hệ thống
- **TEACHER**: Quản lý khóa học và học sinh
- **STUDENT**: Xem khóa học và đăng ký

### Trạng thái người dùng

- **ACTIVE**: Tài khoản hoạt động bình thường
- **INACTIVE**: Tài khoản bị vô hiệu hóa
- **SUSPENDED**: Tài khoản bị tạm khóa

### Luồng xác thực

1. Người dùng đăng nhập qua `POST /auth/login`
2. Server trả về JWT token và thông tin user
3. Client lưu token và gửi trong header `Authorization: Bearer <token>`
4. Server validate token và kiểm tra quyền truy cập

### Permissions

Hệ thống sử dụng permission-based access control với các quyền:

- `student:*` - Quyền của học sinh
- `teacher:*` - Quyền của giáo viên
- `admin:*` - Quyền của admin
- `users:*` - Quyền quản lý người dùng

## 🌐 API Endpoints

### Authentication

- `POST /auth/login` - Đăng nhập
- `GET /auth/profile` - Lấy thông tin profile
- `PUT /auth/profile` - Cập nhật profile
- `PUT /auth/change-password` - Đổi mật khẩu
- `POST /auth/forgot-password` - Quên mật khẩu
- `POST /auth/reset-password` - Đặt lại mật khẩu

### Users

- `GET /users` - Lấy danh sách users (Admin)
- `POST /users` - Tạo user mới (Admin)
- `GET /users/:id` - Lấy thông tin user
- `PUT /users/:id` - Cập nhật user
- `DELETE /users/:id` - Xóa user (Admin)
- `POST /users/bulk-create` - Tạo users hàng loạt (Admin)

### Courses

- `GET /courses` - Lấy danh sách khóa học
- `POST /courses` - Tạo khóa học mới (Teacher/Admin)
- `GET /courses/:id` - Lấy chi tiết khóa học
- `PUT /courses/:id` - Cập nhật khóa học
- `DELETE /courses/:id` - Xóa khóa học (Admin)
- `POST /courses/:id/enroll` - Đăng ký khóa học (Student)

### Categories

- `GET /categories` - Lấy danh sách danh mục
- `POST /categories` - Tạo danh mục mới (Admin)
- `PUT /categories/:id` - Cập nhật danh mục (Admin)
- `DELETE /categories/:id` - Xóa danh mục (Admin)

## 🗄️ Database Schema

### Users Table

- `id` (Primary Key)
- `username` (Unique)
- `email` (Unique)
- `password` (Hashed)
- `firstName`
- `lastName`
- `role` (ENUM: student, teacher, admin)
- `status` (ENUM: active, inactive, suspended)
- `createdAt`
- `updatedAt`

### Courses Table

- `id` (Primary Key)
- `title`
- `description`
- `categoryId` (Foreign Key)
- `teacherId` (Foreign Key)
- `status`
- `createdAt`
- `updatedAt`

### Categories Table

- `id` (Primary Key)
- `name`
- `description`
- `createdAt`
- `updatedAt`

### Enrollments Table

- `id` (Primary Key)
- `studentId` (Foreign Key)
- `courseId` (Foreign Key)
- `enrolledAt`
- `status`

## 🔧 Scripts có sẵn

```bash
npm run start          # Chạy ứng dụng
npm run start:dev      # Chạy development với watch mode
npm run start:debug    # Chạy với debug mode
npm run start:prod     # Chạy production
npm run build          # Build ứng dụng
npm run test           # Chạy unit tests
npm run test:watch     # Chạy tests với watch mode
npm run test:cov       # Chạy tests với coverage
npm run test:e2e       # Chạy e2e tests
npm run lint           # Chạy ESLint
npm run format         # Format code với Prettier
```

## 🐛 Troubleshooting

### Lỗi kết nối Database

- Kiểm tra PostgreSQL có đang chạy không
- Kiểm tra thông tin kết nối trong `.env`
- Kiểm tra database đã được tạo chưa
- Kiểm tra user có quyền truy cập database

### Lỗi Port và CORS

- **Kiểm tra port không bị trùng**: Backend và Frontend phải chạy trên port khác nhau
- Backend: PORT=3001 (hoặc port khác), Frontend: port 3000 (mặc định)
- Kiểm tra `FRONTEND_URL` trong `.env` của backend
- Kiểm tra `NEXT_PUBLIC_API_URL` trong `.env.local` của frontend
- Kiểm tra CORS settings trên backend

### Lỗi JWT

- Kiểm tra `JWT_SECRET` trong `.env`
- Kiểm tra token có hết hạn không
- Kiểm tra format của Authorization header

### Lỗi CORS

- Kiểm tra `FRONTEND_URL` trong `.env`
- Kiểm tra CORS configuration trong `main.ts`

### Lỗi Upload File

- Kiểm tra thư mục `uploads` có tồn tại không
- Kiểm tra quyền ghi file
- Kiểm tra file size limit (10MB)

## 📝 Ghi chú

- Dự án sử dụng NestJS với TypeScript strict mode
- Database synchronization được tắt để tránh thay đổi schema tự động
- File upload được giới hạn ở CSV và XLSX
- Email service cần cấu hình SMTP để hoạt động
- Validation được áp dụng toàn cục với class-validator

## 🤝 Đóng góp

1. Fork dự án
2. Tạo feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Mở Pull Request

## 📄 License

Dự án này được phân phối dưới giấy phép MIT. Xem file `LICENSE` để biết thêm chi tiết.
