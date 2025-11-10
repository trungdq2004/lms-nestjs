import { IsNotEmpty, IsString, MinLength, Matches } from 'class-validator';

export class ResetPasswordDto {
  @IsNotEmpty({ message: 'Mã reset là bắt buộc' })
  @IsString({ message: 'Mã reset phải là chuỗi ký tự' })
  token: string;

  @IsNotEmpty({ message: 'Mật khẩu mới là bắt buộc' })
  @IsString({ message: 'Mật khẩu mới phải là chuỗi ký tự' })
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^~_\-+=()\[\]{}|\\:;"'<>,./])[A-Za-z\d@$!%*?&#^~_\-+=()\[\]{}|\\:;"'<>,./]/, {
    message:
      'Mật khẩu phải chứa ít nhất một chữ hoa, một chữ thường, một số và một ký tự đặc biệt',
  })
  newPassword: string;

  @IsNotEmpty({ message: 'Xác nhận mật khẩu là bắt buộc' })
  @IsString({ message: 'Xác nhận mật khẩu phải là chuỗi ký tự' })
  confirmPassword: string;
}
