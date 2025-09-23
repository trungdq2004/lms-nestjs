import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { UsersService } from './modules/users/users.service';
import { UserRole } from './modules/users/entities/users.entity';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Bật validation toàn cục
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Bật CORS
  app.enableCors();

  // Tùy chọn: khởi tạo admin một lần nếu bật qua biến môi trường
  if (process.env.BOOTSTRAP_ADMIN === 'true') {
    try {
      const usersService = app.get(UsersService);
      const existingAdmins = await usersService.findByRole(UserRole.ADMIN);
      if (!existingAdmins || existingAdmins.length === 0) {
        const username = process.env.ADMIN_USERNAME;
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;
        const firstName = process.env.ADMIN_FIRST_NAME;
        const lastName = process.env.ADMIN_LAST_NAME;

        if (!username || !email || !password || !firstName || !lastName) {
          throw new Error(
            'Missing required envs for admin bootstrap: ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FIRST_NAME, ADMIN_LAST_NAME',
          );
        }

        await usersService.create({
          username,
          email,
          password,
          firstName,
          lastName,
          role: UserRole.ADMIN,
        });
        console.log('[BOOTSTRAP] Admin user created (username, email):', {
          username,
          email,
        });
      } else {
        console.log('[BOOTSTRAP] Admin exists, skip creating default admin');
      }
    } catch (err) {
      console.error('[BOOTSTRAP] Failed to ensure admin exists:', err);
    }
  }

  await app.listen(process.env.PORT ?? 3000);
  console.log(
    `Application is running on: http://localhost:${process.env.PORT ?? 3000}`,
  );
}
bootstrap();
