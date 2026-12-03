export const employeeAttendanceManagers = ['Super Admin', 'School Admin', 'Principal'];
export const employeeAttendanceStatuses = ['Present', 'Absent', 'Leave'] as const;
export const canMarkEmployeeAttendance = (role:string) => employeeAttendanceManagers.includes(role);
