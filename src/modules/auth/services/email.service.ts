import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER || 'your-email@gmail.com',
        pass: process.env.EMAIL_PASS || 'your-app-password',
      },
    });
  }

  async sendPasswordResetEmail(
    email: string,
    resetToken: string,
  ): Promise<void> {
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/reset-password?token=${resetToken}`;

    const mailOptions = {
      from: process.env.EMAIL_USER || 'noreply@lms.com',
      to: email,
      subject: 'Đặt lại mật khẩu - Hệ thống LMS',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Yêu cầu đặt lại mật khẩu</h2>
          <p>Xin chào,</p>
          <p>Bạn đã yêu cầu đặt lại mật khẩu cho tài khoản LMS của mình.</p>
          <p>Nhấn vào nút bên dưới để đặt lại mật khẩu:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}"
               style="background-color: #007bff; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
              Đặt lại mật khẩu
            </a>
          </div>
          <p>Hoặc sao chép và dán liên kết này vào trình duyệt:</p>
          <p style="word-break: break-all; color: #666;">${resetUrl}</p>
          <p><strong>Để test, mã đặt lại mật khẩu của bạn là:</strong></p>
          <p style="background-color: #f8f9fa; padding: 10px; border-radius: 5px; font-family: monospace; font-size: 14px; color: #333;">${resetToken}</p>
          <p><strong>Mã này sẽ hết hạn sau 5 phút.</strong></p>
          <p>Nếu bạn không yêu cầu đặt lại mật khẩu này, vui lòng bỏ qua email này.</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #666; font-size: 12px;">
            Đây là tin nhắn tự động từ Hệ thống LMS. Vui lòng không trả lời email này.
          </p>
        </div>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      this.logger.log(`Password reset email sent to ${email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send password reset email to ${email}:`,
        error,
      );
      throw new Error('Failed to send password reset email');
    }
  }

  async sendPasswordResetConfirmation(email: string): Promise<void> {
    const mailOptions = {
      from: process.env.EMAIL_USER || 'noreply@lms.com',
      to: email,
      subject: 'Đặt lại mật khẩu thành công - Hệ thống LMS',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #28a745;">Đặt lại mật khẩu thành công</h2>
          <p>Xin chào,</p>
          <p>Mật khẩu của bạn đã được đặt lại thành công cho tài khoản LMS.</p>
          <p>Nếu bạn không thực hiện thay đổi này, vui lòng liên hệ đội ngũ hỗ trợ ngay lập tức.</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #666; font-size: 12px;">
            Đây là tin nhắn tự động từ Hệ thống LMS. Vui lòng không trả lời email này.
          </p>
        </div>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      this.logger.log(`Password reset confirmation email sent to ${email}`);
    } catch (error) {
      this.logger.error(
        `Failed to send password reset confirmation email to ${email}:`,
        error,
      );
    }
  }

  async sendOtpEmail(email: string, otpCode: string): Promise<void> {
    const mailOptions = {
      from: process.env.EMAIL_USER || 'noreply@lms.com',
      to: email,
      subject: 'Mã OTP đặt lại mật khẩu - Hệ thống LMS',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Mã OTP đặt lại mật khẩu</h2>
          <p>Xin chào,</p>
          <p>Bạn đã yêu cầu đặt lại mật khẩu cho tài khoản LMS của mình.</p>
          <p>Sử dụng mã OTP bên dưới để xác thực:</p>
          <div style="text-align: center; margin: 30px 0;">
            <div style="background-color: #f8f9fa; padding: 20px; border-radius: 10px; border: 2px solid #007bff;">
              <h1 style="color: #007bff; font-size: 32px; margin: 0; letter-spacing: 5px;">${otpCode}</h1>
            </div>
          </div>
          <p><strong>Mã OTP này sẽ hết hạn sau 5 phút.</strong></p>
          <p>Nếu bạn không yêu cầu đặt lại mật khẩu này, vui lòng bỏ qua email này.</p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #eee;">
          <p style="color: #666; font-size: 12px;">
            Đây là tin nhắn tự động từ Hệ thống LMS. Vui lòng không trả lời email này.
          </p>
        </div>
      `,
    };

    try {
      await this.transporter.sendMail(mailOptions);
      this.logger.log(`OTP email sent to ${email}`);
    } catch (error) {
      this.logger.error(`Failed to send OTP email to ${email}:`, error);
      throw new Error('Failed to send OTP email');
    }
  }
}
