import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config'; // Ajout de ConfigService
import { MailerModule } from '@nestjs-modules/mailer'; // Import du module Mailer
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { SallesModule } from './salles/salles.module';
import { CameraModule } from './cameras/camera.module';
import { EmploiModule } from './emploi/emploi.module';
import { InstitutModule } from './instituts/institut.module';
import { DepartementModule } from './departements/departement.module';
import { ClasseModule } from './classes/classe.module';
import { EtudiantModule } from './etudiants/etudiant.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { MessageModule } from './messages/message.module';
import { StreamModule } from './stream/stream.module';
import { ReclamationsModule } from './reclamations/reclamations.module';
import { ResponsableModule } from './responsable/responsable.module';
import { ReclamationsInternesModule } from './reclamations-internes/reclamations-internes.module';
import { CapteursModule } from './capteurs/capteurs.module';
import { ServeStaticModule } from '@nestjs/serve-static';
import { EnseignantModule } from './enseignant/enseignant.module';
import { join } from 'path';
import { AiDeviceAuthModule } from './ai-device-auth/ai-device-auth.module';
import { AnnotationsIAModule } from './annotations-ia/annotations-ia.module';
import { PresencesModule } from './presences/presences.module';
import { SuperAdminDashboardModule } from './super-admin-dashboard/super-admin-dashboard.module';
@Module({
  imports: [
    // Charge le fichier .env
    ConfigModule.forRoot({ isGlobal: true }),

    // Connexion PostgreSQL
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT ?? '5432'),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: true,
    }),

    // Configuration du service d'Email (Nodemailer)
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (config: ConfigService) => ({
        transport: {
          host: 'smtp.gmail.com',
          port: 587,
          secure: false, // Utilise SSL
          auth: {
            user: config.get('EMAIL_USER'), //email dans .env
            pass: config.get('EMAIL_PASS'), // le mot de passe d'application dans .env
          },
        },
        defaults: {
          from: '"SmartClass Admin" <no-reply@smartclass.com>',
        },
      }),
      inject: [ConfigService],

    }),
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'firmware'),
      serveRoot: '/firmware',
    }),
    ConfigModule.forRoot({ isGlobal: true }),
    UsersModule,
    AuthModule,
    SallesModule,
    CameraModule,
    EmploiModule,
    InstitutModule,
    DepartementModule,
    ClasseModule,
    EtudiantModule,
    DashboardModule,
    MessageModule,
    StreamModule,
    ReclamationsModule,
    ResponsableModule,
    ReclamationsInternesModule,
    CapteursModule,
    EnseignantModule,
    AiDeviceAuthModule,
    AnnotationsIAModule,
    PresencesModule,
    SuperAdminDashboardModule,
  ],

  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }