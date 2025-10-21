export enum Permission {
  // Student permissions
  STUDENT_COURSES = 'student:courses',
  STUDENT_ASSIGNMENTS = 'student:assignments',
  STUDENT_GRADES = 'student:grades',
  STUDENT_PROFILE = 'student:profile',
  STUDENT_DASHBOARD = 'student:dashboard',

  // Teacher permissions
  TEACHER_COURSES = 'teacher:courses',
  TEACHER_STUDENTS = 'teacher:students',
  TEACHER_ASSIGNMENTS = 'teacher:assignments',
  TEACHER_GRADES = 'teacher:grades',
  TEACHER_PROFILE = 'teacher:profile',
  TEACHER_DASHBOARD = 'teacher:dashboard',

  // Admin permissions
  ADMIN_DASHBOARD = 'admin:dashboard',
  ADMIN_USERS = 'admin:users',
  ADMIN_COURSES = 'admin:courses',
  ADMIN_REPORTS = 'admin:reports',
  ADMIN_SETTINGS = 'admin:settings',
  ADMIN_PROFILE = 'admin:profile',

  // Manager permissions
  MANAGER_DASHBOARD = 'manager:dashboard',
  MANAGER_COURSES = 'manager:courses',
  MANAGER_TEACHERS = 'manager:teachers',
  MANAGER_STUDENTS = 'manager:students',
  MANAGER_REPORTS = 'manager:reports',
  MANAGER_SCHEDULE = 'manager:schedule',
  MANAGER_PROFILE = 'manager:profile',

  // User management permissions
  USERS_READ = 'users:read',
  USERS_WRITE = 'users:write',
  USERS_DELETE = 'users:delete',
  USERS_CREATE = 'users:create',
}
