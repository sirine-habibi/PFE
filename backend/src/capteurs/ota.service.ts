import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Device } from './entities/device.entity';
import { Firmware } from './entities/firmware.entity';
import { CapteursGateway } from './capteurs.gateway';
import { CapteursService } from './capteurs.service';
import { FirmwareService } from './firmware.service';
import { getLocalIp } from '../common/get-local-ip';

// ★ Type explicite pour le résultat d'un push OTA sur un device
export interface OtaPushResult {
    deviceId: string;
    skipped: boolean;
    reason?: string;
    success?: boolean;
    error?: string;
    topic?: string;
    command?: string;
}

@Injectable()
export class OtaService {
    private readonly logger = new Logger(OtaService.name);
    private readonly THROTTLE_MS = 400;

    constructor(
        @InjectRepository(Device) private readonly deviceRepo: Repository<Device>,
        private readonly capteurs: CapteursService,
        private readonly gateway: CapteursGateway,
        private readonly firmwareService: FirmwareService,
    ) { }

    private buildFirmwareUrl(filename: string): string {
        const host = process.env.SERVER_HOST || getLocalIp();
        const port = process.env.PORT ?? 3000;
        return `http://${host}:${port}/firmware/${filename}`;
    }

    private async pushOta(device: Device, fw: Firmware): Promise<OtaPushResult> {
        if (device.archive || !device.actif) {
            return { deviceId: device.deviceId, skipped: true, reason: 'inactif/archivé' };
        }
        if (device.status !== 'online') {
            return { deviceId: device.deviceId, skipped: true, reason: 'hors ligne' };
        }

        const url = this.buildFirmwareUrl(fw.filename);
        const r = this.capteurs.sendCommand(device.deviceId, `update:${url}`);

        if (r.success) {
            device.otaStatus = 'pending';
            device.otaRequestedAt = new Date();
            device.otaError = null;
            await this.deviceRepo.save(device);
            this.gateway.emitToSuperAdmin('device:ota', {
                deviceId: device.deviceId,
                otaStatus: 'pending',
                targetVersion: fw.version,
            });
        }

        return {
            deviceId: device.deviceId,
            skipped: false,
            success: r.success,
            error: (r as any).error,
            topic: (r as any).topic,
            command: (r as any).command,
        };
    }

    async updateOneDevice(deviceId: string): Promise<OtaPushResult> {
        const device = await this.deviceRepo.findOne({ where: { deviceId } });
        if (!device) throw new NotFoundException(`Device "${deviceId}" introuvable.`);
        const fw = await this.firmwareService.getActiveOrFail();
        return this.pushOta(device, fw);
    }

    async updateInstitut(institutId: number) {
        const fw = await this.firmwareService.getActiveOrFail();
        const devices = await this.deviceRepo.find({ where: { institutId, archive: false } });
        if (devices.length === 0) throw new NotFoundException('Aucun device pour cet institut.');

        const results: OtaPushResult[] = []; // ★ type explicite
        for (const d of devices) {
            results.push(await this.pushOta(d, fw));
            await this.sleep(this.THROTTLE_MS);
        }
        this.logger.log(`OTA institut #${institutId} → ${devices.length} device(s), version ${fw.version}`);
        return { total: devices.length, version: fw.version, results };
    }

    async updateAll() {
        const fw = await this.firmwareService.getActiveOrFail();
        const devices = await this.deviceRepo.find({ where: { archive: false } });
        if (devices.length === 0) throw new NotFoundException('Aucun device enregistré.');

        const results: OtaPushResult[] = []; // ★ type explicite
        for (const d of devices) {
            results.push(await this.pushOta(d, fw));
            await this.sleep(this.THROTTLE_MS);
        }
        this.logger.log(`OTA global → ${devices.length} device(s), version ${fw.version}`);
        return { total: devices.length, version: fw.version, results };
    }

    private sleep(ms: number) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
}