import {
  Controller,
  Post,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards';
import * as fs from 'fs';
import * as path from 'path';
import { extname } from 'path';

@Controller('files')
@UseGuards(JwtAuthGuard)
export class FilesController {
  @Post('upload/video')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
      fileFilter: (req, file, cb) => {
        const allowedMimes = [
          'video/mp4',
          'video/mpeg',
          'video/quicktime',
          'video/x-msvideo',
        ];
        if (allowedMimes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error('Chỉ hỗ trợ file video: MP4, MPEG, MOV, AVI'), false);
        }
      },
    }),
  )
  uploadVideo(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new Error('Không có file được tải lên');
    }

    const uploadBaseDir =
      process.env.UPLOAD_DIR ||
      path.join(__dirname, '..', '..', '..', 'uploads');
    const uploadDir = path.join(uploadBaseDir, 'videos');

    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Tạo tên file duy nhất
    const uniqueName =
      Date.now() +
      '-' +
      Math.round(Math.random() * 1e9) +
      extname(file.originalname);
    const filePath = path.join(uploadDir, uniqueName);

    // Lưu file
    fs.writeFileSync(filePath, file.buffer);

    // Trả về URL
    const fileUrl = `/uploads/videos/${uniqueName}`;
    return { fileUrl, filename: uniqueName };
  }

  @Post('upload/document')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
      fileFilter: (req, file, cb) => {
        const allowedMimes = [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-powerpoint',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        ];
        if (allowedMimes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error('Chỉ hỗ trợ file: PDF, DOC, DOCX, PPT, PPTX'), false);
        }
      },
    }),
  )
  uploadDocument(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new Error('Không có file được tải lên');
    }

    // Sử dụng thư mục từ environment variable hoặc default
    const uploadBaseDir =
      process.env.UPLOAD_DIR ||
      path.join(__dirname, '..', '..', '..', 'uploads');
    const uploadDir = path.join(uploadBaseDir, 'documents');

    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Tạo tên file duy nhất
    const uniqueName =
      Date.now() +
      '-' +
      Math.round(Math.random() * 1e9) +
      extname(file.originalname);
    const filePath = path.join(uploadDir, uniqueName);

    // Lưu file
    fs.writeFileSync(filePath, file.buffer);

    // Trả về URL
    const fileUrl = `/uploads/documents/${uniqueName}`;
    return { fileUrl, filename: uniqueName };
  }
}
