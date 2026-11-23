import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express'; // Import indispensable
import { join } from 'path';
import { ValidationPipe } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { spawn, ChildProcess } from 'child_process';


let processusIA: ChildProcess | null = null;

function demarrerIA() {
  if (processusIA && !processusIA.killed) {
    console.log('Le service IA est déjà lancé.');
    return;
  }

  const python = 'C:\\Users\\sirin\\Desktop\\PFE\\ia\\.venv\\Scripts\\python.exe';

  const script = 'C:\\Users\\sirin\\Desktop\\PFE\\ia\\smartclass_temps_reel.py';

  processusIA = spawn(python, [script], {
    cwd: 'C:\\Users\\sirin\\Desktop\\PFE\\ia',
    stdio: 'inherit',
    windowsHide: false,
  });

  processusIA.on('error', (erreur) => {
    console.error('Erreur démarrage IA :', erreur);
  });

  processusIA.on('exit', (code) => {
    console.log(`Service IA arrêté. Code : ${code}`);
    processusIA = null;
  });
}
async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);


  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  //Autorise le frontend React à communiquer avec le backend
  app.enableCors({
    origin: ['http://localhost:3001', 'http://localhost:5173'], // Port de React
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD'],
    credentials: true,
  });
  app.useStaticAssets(join(__dirname, '..', 'uploads'), {
    prefix: '/uploads/',
  });
  app.useStaticAssets(join(__dirname, '..', 'firmware'), {
    prefix: '/firmware/',
  });

  app.enableShutdownHooks();

  app.enableShutdownHooks();

  app.getHttpServer().on('close', () => {
    if (processusIA && !processusIA.killed) {
      processusIA.kill();
      console.log('Service IA arrêté.');
    }
  });
  await app.listen(process.env.PORT ?? 3000);
  console.log('Backend SmartClass démarré.');

  demarrerIA();
}


bootstrap();
