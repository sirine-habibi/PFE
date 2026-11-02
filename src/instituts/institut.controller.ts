import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Delete,
  Param,
  UseInterceptors,
  UploadedFile,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { InstitutService } from './institut.service';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';

@Controller('instituts')
export class InstitutController {
  constructor(private readonly institutService: InstitutService) { }

  // --- 1. ROUTES STATIQUES (SANS :id) ---

  @Get('stats') // ✅ PLACER ICI : Avant les routes avec :id
  async getGlobalStats() {
    return this.institutService.getStats();
  }

  @Get('available')
  async getAvailable() {
    return this.institutService.findAvailable();
  }
  @Get('archived')
  async getArchived() {
    return this.institutService.findArchived();
  }
  @Get('geocode-all')
  async geocodeAll() {
    return this.institutService.geocodeExisting();
  }
  @Get()
  findAll() {
    return this.institutService.findAll();
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('logo', {
      storage: diskStorage({
        destination: './uploads/logos',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  create(@UploadedFile() file: Express.Multer.File, @Body() body: any) {
    const data = {
      ...body,
      logo: file ? file.filename : null,
      effectif: Number(body.effectif) || 0,
      nbDepartements: Number(body.nbDepartements) || 0,
      nbSalles: Number(body.nbSalles) || 0,
    };
    return this.institutService.create(data);
  }

  // --- 2. ROUTES DYNAMIQUES (AVEC :id) ---
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return this.institutService.findOne(id);
  }
  @Patch(':id/archive')
  async archive(@Param('id', ParseIntPipe) id: number) {
    return this.institutService.archive(id);
  }

  @Patch(':id/unarchive')
  async unarchive(@Param('id', ParseIntPipe) id: number) {
    return this.institutService.unarchive(id);
  }
  @Patch(':id/config-horaires')
  async updateConfigHoraires(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      heureDebutJournee: string;
      heureFinJournee: string;
      heureDebutPause: string;
      heureFinPause: string;
      dureeCreneauMinutes: number;
    },
  ) {
    return this.institutService.updateConfigHoraires(id, body);
  }
  @Get(':id/config-horaires')
  async getConfigHoraires(@Param('id', ParseIntPipe) id: number) {
    return this.institutService.getConfigHoraires(id);
  }

  @Get(':id/stats-dynamiques')
  async getStatsDynamiques(@Param('id', ParseIntPipe) id: number) {
    return this.institutService.getStatsDynamiques(id);
  }
  @Patch(':id')
  @UseInterceptors(
    FileInterceptor('logo', {
      storage: diskStorage({
        destination: './uploads/logos',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);

          cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
    }),
  )
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const updateData = { ...body };

    if (body.effectif) {
      updateData.effectif = Number(body.effectif);
    }

    if (body.nbDepartements) {
      updateData.nbDepartements = Number(body.nbDepartements);
    }

    if (body.nbSalles) {
      updateData.nbSalles = Number(body.nbSalles);
    }

    return this.institutService.update(id, updateData, file?.filename);
  }
  @Delete(':id')
  async delete(
    @Param('id', ParseIntPipe) id: number,
    @Query('force') force?: string,
  ) {
    return this.institutService.delete(id, force === 'true');
  }
}
