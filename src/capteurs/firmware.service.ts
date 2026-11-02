import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Firmware } from './entities/firmware.entity';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class FirmwareService {
    constructor(
        @InjectRepository(Firmware) private readonly repo: Repository<Firmware>,
    ) { }

    findAll() {
        return this.repo.find({ order: { uploadedAt: 'DESC' } });
    }

    getActive() {
        return this.repo.findOne({ where: { active: true } });
    }

    async getActiveOrFail(): Promise<Firmware> {
        const fw = await this.getActive();
        if (!fw) throw new NotFoundException('Aucun firmware actif. Veuillez en uploader un.');
        return fw;
    }

    async upload(file: Express.Multer.File, version: string, notes?: string): Promise<Firmware> {
        const existing = await this.repo.findOne({ where: { version } });
        if (existing) {
            // On nettoie le fichier uploadé pour rien
            fs.unlink(file.path, () => { });
            throw new ConflictException(`La version "${version}" existe déjà.`);
        }
        await this.repo.update({ active: true }, { active: false });
        const fw = this.repo.create({
            version,
            filename: file.filename,
            size: file.size,
            notes: notes ?? null,
            active: true,
        });
        return this.repo.save(fw);
    }

    async setActive(id: number): Promise<Firmware> {
        const fw = await this.repo.findOne({ where: { id } });
        if (!fw) throw new NotFoundException('Firmware introuvable.');
        await this.repo.update({ active: true }, { active: false });
        fw.active = true;
        return this.repo.save(fw);
    }

    async remove(id: number): Promise<void> {
        const fw = await this.repo.findOne({ where: { id } });
        if (!fw) throw new NotFoundException('Firmware introuvable.');
        if (fw.active) throw new ConflictException('Impossible de supprimer le firmware actif.');
        const filePath = path.join(process.cwd(), 'firmware', fw.filename);
        fs.unlink(filePath, () => { });
        await this.repo.remove(fw);
    }
}