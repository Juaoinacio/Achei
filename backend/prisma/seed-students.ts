import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';
import { UserRole } from '@prisma/client';

export const initialStudents = [
  {
    name: 'Gustavo Henrique Caxambú',
    email: 'gustavo.caxambu@unochapeco.edu.br',
    academicCourse: 'Ciência da Computação',
    academicPeriod: 6,
    reputationScore: 45,
  },
  {
    name: 'Matheus Donati Roversi',
    email: 'dont@unochapeco.edu.br',
    academicCourse: 'Medicina',
    academicPeriod: 4,
    reputationScore: 32,
  },
  {
    name: 'Pedro Eduardo Sansigolo',
    email: 'pedro.sansigolo@unochapeco.edu.br',
    academicCourse: 'Direito',
    academicPeriod: 8,
    reputationScore: 20,
  },
];

export async function seedStudents() {
  console.log('🎒 Populando 3 estudantes oficiais da Unochapecó...');

  const defaultPassword = 'barata123';
  const passwordHash = await bcrypt.hash(defaultPassword, 10);

  for (const student of initialStudents) {
    const record = await prisma.user.upsert({
      where: { email: student.email },
      update: {
        name: student.name,
        academicCourse: student.academicCourse,
        academicPeriod: student.academicPeriod,
        reputationScore: student.reputationScore,
        role: UserRole.STUDENT,
        isVerified: true,
      },
      create: {
        name: student.name,
        email: student.email,
        passwordHash,
        academicCourse: student.academicCourse,
        academicPeriod: student.academicPeriod,
        reputationScore: student.reputationScore,
        role: UserRole.STUDENT,
        isVerified: true,
      },
    });

    console.log(`  ✓ Estudante: ${record.name} (${record.academicCourse}) - ${record.reputationScore} Unopoints`);
  }

  console.log(`✅ ${initialStudents.length} estudantes cadastrados com sucesso! (Senha padrão: ${defaultPassword})`);
}

if (require.main === module) {
  seedStudents()
    .catch((e) => {
      console.error('❌ Erro no seed de estudantes:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
