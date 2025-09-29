import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, PermissionsGuard } from '../auth/guards';
import { Permissions } from '../auth/decorators';
import { Permission } from '../../common/enums/permissions.enum';

@Controller('roles')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RolesController {
  constructor() {}

  // Student endpoints
  @Get('student/courses')
  @Permissions(Permission.STUDENT_COURSES)
  getStudentCourses() {
    return { message: 'Access granted to student courses page' };
  }

  @Get('student/assignments')
  @Permissions(Permission.STUDENT_ASSIGNMENTS)
  getStudentAssignments() {
    return { message: 'Access granted to student assignments page' };
  }

  @Get('student/grades')
  @Permissions(Permission.STUDENT_GRADES)
  getStudentGrades() {
    return { message: 'Access granted to student grades page' };
  }

  @Get('student/profile')
  @Permissions(Permission.STUDENT_PROFILE)
  getStudentProfile() {
    return { message: 'Access granted to student profile page' };
  }

  @Get('student/dashboard')
  @Permissions(Permission.STUDENT_DASHBOARD)
  getStudentDashboard() {
    return { message: 'Access granted to student dashboard page' };
  }

  // Teacher endpoints
  @Get('teacher/courses')
  @Permissions(Permission.TEACHER_COURSES)
  getTeacherCourses() {
    return { message: 'Access granted to teacher courses page' };
  }

  @Get('teacher/students')
  @Permissions(Permission.TEACHER_STUDENTS)
  getTeacherStudents() {
    return { message: 'Access granted to teacher students page' };
  }

  @Get('teacher/assignments')
  @Permissions(Permission.TEACHER_ASSIGNMENTS)
  getTeacherAssignments() {
    return { message: 'Access granted to teacher assignments page' };
  }

  @Get('teacher/grades')
  @Permissions(Permission.TEACHER_GRADES)
  getTeacherGrades() {
    return { message: 'Access granted to teacher grades page' };
  }

  @Get('teacher/profile')
  @Permissions(Permission.TEACHER_PROFILE)
  getTeacherProfile() {
    return { message: 'Access granted to teacher profile page' };
  }

  @Get('teacher/dashboard')
  @Permissions(Permission.TEACHER_DASHBOARD)
  getTeacherDashboard() {
    return { message: 'Access granted to teacher dashboard page' };
  }

  // Admin endpoints
  @Get('admin/dashboard')
  @Permissions(Permission.ADMIN_DASHBOARD)
  getAdminDashboard() {
    return { message: 'Access granted to admin dashboard page' };
  }

  @Get('admin/users')
  @Permissions(Permission.ADMIN_USERS)
  getAdminUsers() {
    return { message: 'Access granted to admin users page' };
  }

  @Get('admin/courses')
  @Permissions(Permission.ADMIN_COURSES)
  getAdminCourses() {
    return { message: 'Access granted to admin courses page' };
  }

  @Get('admin/reports')
  @Permissions(Permission.ADMIN_REPORTS)
  getAdminReports() {
    return { message: 'Access granted to admin reports page' };
  }

  @Get('admin/settings')
  @Permissions(Permission.ADMIN_SETTINGS)
  getAdminSettings() {
    return { message: 'Access granted to admin settings page' };
  }

  @Get('admin/profile')
  @Permissions(Permission.ADMIN_PROFILE)
  getAdminProfile() {
    return { message: 'Access granted to admin profile page' };
  }
}
