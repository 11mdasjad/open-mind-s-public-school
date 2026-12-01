export const generatedRoles = ['Class Teacher', 'Teacher', 'Employee'] as const;

export function schoolLoginEmail(name: string) {
  const local = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/[\s-]+/g, '.');
  return local ? `${local}@openmind.in` : '';
}

export type GeneratedCredential = {
  userId: string; name: string; email: string; employeeNo: string;
  password: string; portal: string; role: string;
};

export const mappingKey = (className:string,section='',session='') => JSON.stringify([className,section,session]);
