import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/prisma';
import { UserRole } from '@prisma/client';

export async function seedAdmin() {
  console.log('⚡ Iniciando seed do usuário Administrador...');

  const email = (process.env.ADMIN_EMAIL || 'admin.uno@unochapeco.edu.br').toLowerCase().trim();
  const plainPassword = process.env.ADMIN_PASSWORD;

  const existingAdmin = await prisma.user.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, role: true },
  });

  if (existingAdmin) {
    // Nunca sobrescreve a senha de um administrador já existente
    const admin = await prisma.user.update({
      where: { email },
      data: {
        role: UserRole.ADMIN,
        isVerified: true,
      },
      select: { id: true, name: true, email: true, role: true },
    });
    console.log(`✅ Administrador já cadastrado e verificado: ${admin.email} (${admin.role})`);
    return admin;
  }

  if (!plainPassword) {
    if (process.env.NODE_ENV === 'production') {
      console.warn(
        '⚠️ ADMIN_PASSWORD não configurado nas variáveis de ambiente — pulando criação inicial do administrador.'
      );
      return null;
    }
    console.warn(
      '⚠️ ADMIN_PASSWORD não definido no .env (ambiente dev/test) — pulando criação do administrador. Defina ADMIN_PASSWORD no .env para criar.'
    );
    return null;
  }

  if (plainPassword.length < 8) {
    throw new Error('ADMIN_PASSWORD deve conter no mínimo 8 caracteres.');
  }

  const passwordHash = await bcrypt.hash(plainPassword, 10);

  const admin = await prisma.user.create({
    data: {
      name: process.env.ADMIN_NAME || 'Administrador Unochapecó',
      email,
      passwordHash,
      role: UserRole.ADMIN,
      academicCourse: 'DTI - Tecnologia da Informação',
      academicPeriod: null,
      workLocation: 'Bloco R',
      isVerified: true,
      reputationScore: 0,
    },
    select: { id: true, name: true, email: true, role: true },
  });

  console.log(`✅ Usuário Administrador criado com sucesso: ${admin.email} (${admin.role})`);
  return admin;
}

if (require.main === module) {
  seedAdmin()
    .catch((e) => {
      console.error('❌ Erro ao criar usuário admin:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
