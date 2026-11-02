import { Injectable, Logger, OnModuleInit, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SeuilCapteur } from './entities/seuil-capteur.entity';
import { UpdateSeuilDto } from './dto/update-seuil.dto';

const DEFAULTS = [
    { capteur: 'temperature', label: 'Température', unite: '°C', min: 18, max: 28, actif: true },
    { capteur: 'humidite', label: 'Humidité', unite: '%', min: 30, max: 70, actif: true },
    { capteur: 'luminosite', label: 'Luminosité', unite: 'lux', min: 300, max: 65535, actif: true },
    { capteur: 'audio_peak_to_peak', label: 'Son', unite: '', min: null, max: 800, actif: true },
];
const LIMITES: Record<string, { min: number; max: number }> = {
    temperature: { min: -40, max: 80 },
    humidite: { min: 0, max: 100 },
    luminosite: { min: 0, max: 65535 },       // BH1750
    audio_peak_to_peak: { min: 0, max: 4095 },
};

@Injectable()
export class SeuilsService implements OnModuleInit {
    private readonly logger = new Logger(SeuilsService.name);
    private cache = new Map<string, SeuilCapteur>();

    constructor(@InjectRepository(SeuilCapteur) private readonly repo: Repository<SeuilCapteur>) { }

    async onModuleInit() {
        for (const d of DEFAULTS) {
            if (!(await this.repo.findOne({ where: { capteur: d.capteur } }))) await this.repo.save(this.repo.create(d));
        }
        await this.reload();
    }

    private async reload() {
        const all = await this.repo.find();
        this.cache = new Map(all.map((s) => [s.capteur, s]));
        this.logger.log(`Seuils : ${all.map((s) => `${s.capteur}[${s.min ?? '-'};${s.max ?? '-'}]`).join(' ')}`);
    }

    getFor(capteur: string) { const s = this.cache.get(capteur); return s?.actif ? s : undefined; }
    getAll() { return this.repo.find({ order: { capteur: 'ASC' } }); }

    async update(capteur: string, dto: UpdateSeuilDto) {
        const s = await this.repo.findOne({ where: { capteur } });
        if (!s) throw new NotFoundException(`Capteur "${capteur}" inconnu.`);
        const min = dto.min !== undefined ? dto.min : s.min;
        const max = dto.max !== undefined ? dto.max : s.max;
        const lim = LIMITES[capteur];
        if (min != null && max != null && min >= max) throw new BadRequestException('Le minimum doit être < au maximum.');
        if (lim) {
            if (min != null && (min < lim.min || min > lim.max)) throw new BadRequestException(`Min hors plage (${lim.min} → ${lim.max} ${s.unite}).`);
            if (max != null && (max < lim.min || max > lim.max)) throw new BadRequestException(`Max hors plage (${lim.min} → ${lim.max} ${s.unite}).`);
        }
        s.min = min; s.max = max;
        if (dto.actif !== undefined) s.actif = dto.actif;
        const saved = await this.repo.save(s);
        await this.reload();
        return saved;
    }
}