import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../users/users.entity';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

dotenv.config();

async function seed() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const userRepo = app.get(getRepositoryToken(User));

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPass = process.env.ADMIN_PASSWORD ?? 'Admin@2026';

  if (!adminEmail) {
    console.error('❌ Erreur : ADMIN_EMAIL n\'est pas défini dans le fichier .env');
    await app.close();
    return;
  }

  // Vérifie si l'admin existe déjà
  const existingAdmin = await userRepo.findOne({
    where: { email: adminEmail }
  });

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash(adminPass, 10);

    const admin = userRepo.create({
      email: adminEmail,
      password: hashedPassword,
      role: 'super_admin',
      username: 'super_admin', 
      nom: 'super_admin',
      prenom: 'Responsable',
    });

    await userRepo.save(admin);
    console.log('-----------------------------------------------');
    console.log('✅ Compte admin créé avec succès !');
    console.log('📧 Email    :', adminEmail);
    console.log('👤 Username :', 'admin');
    console.log('🔑 Password :', adminPass);
    console.log('-----------------------------------------------');
  } else {
    console.log('⚠️ Le compte admin existe déjà.');
  }

  await app.close();
}

seed();