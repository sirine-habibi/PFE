import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as mqtt from 'mqtt';
import { LectureCapteur } from './entities/lecture-capteur.entity';
import { Salle } from '../salles/salle.entity';
import { CapteursGateway } from './capteurs.gateway';
import { NotificationsGateway } from '../etudiants/notifications.gateway';
import { DevicesService } from './devices.service';
import { SeuilsService } from './seuils.service';
import { AlertesService } from './alertes.service';
import { readFileSync } from 'fs';

const SENSOR_KEY_MAP: Record<string, string> = {
    'temperature': 'temperature',
    'humidite': 'humidite',
    'luminosite': 'luminosite',
    'audio/raw': 'audio_raw',
    'audio/voltage': 'audio_voltage',
    'audio/peak_to_peak': 'audio_peak_to_peak',
};

const ALERT_REPEAT_INTERVAL_MS = 15 * 60 * 1000; // rappel toutes les 15 min tant que l'alerte persiste

interface AlertState {
    active: boolean;
    lastNotifiedAt: number;
    alerteId: number | null;
}

@Injectable()
export class CapteursService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(CapteursService.name);
    private client!: mqtt.MqttClient;
    private readonly mqttRoot: string;

    /** État des alertes en cours, clé = "deviceId:capteur" */
    private alertState = new Map<string, AlertState>();

    constructor(
        @InjectRepository(LectureCapteur)
        private readonly lectureRepo: Repository<LectureCapteur>,

        @InjectRepository(Salle)
        private readonly salleRepo: Repository<Salle>,

        private readonly gateway: CapteursGateway,
        private readonly notificationsGateway: NotificationsGateway,
        private readonly devices: DevicesService,
        private readonly seuils: SeuilsService,      // ★ seuils globaux (super admin)
        private readonly alertes: AlertesService,    // ★ persistance des alertes
    ) {
        this.mqttRoot = process.env.MQTT_ROOT || 'smartclass';
    }

    onModuleInit() {
        this.connectMqtt();
    }

    onModuleDestroy() {
        if (this.client) this.client.end(true);
    }

    // ============================================================
    // MQTT
    // ============================================================

    private connectMqtt() {
        const url = process.env.MQTT_URL || 'mqtt://localhost:1883';
        const username = process.env.MQTT_USERNAME || undefined;
        const password = process.env.MQTT_PASSWORD || undefined;

        this.logger.log(`Connexion au broker MQTT : ${url}`);

        const caPath = process.env.MQTT_CA_PATH;

        this.client = mqtt.connect(url, {
            username,
            password,
            clientId: 'smartclass-backend-' + Math.random().toString(16).slice(2),
            reconnectPeriod: 3000,
            ...(caPath ? { ca: readFileSync(caPath) } : {}),
            rejectUnauthorized: process.env.MQTT_REJECT_UNAUTHORIZED !== 'false',
        });

        this.client.on('connect', () => {
            this.logger.log('✅ Connecté au broker MQTT.');
            const topics = [
                `${this.mqttRoot}/+/capteurs/#`,
                `${this.mqttRoot}/+/status`,
                `${this.mqttRoot}/+/commands/ack`,
                `${this.mqttRoot}/+/firmware/version`,
            ];
            this.client.subscribe(topics, (err) => {
                if (err) this.logger.error(`Erreur abonnement MQTT : ${err.message}`);
                else this.logger.log(`Abonné aux topics : ${topics.join(', ')}`);
            });
        });

        this.client.on('reconnect', () => this.logger.warn('Reconnexion au broker MQTT en cours...'));
        this.client.on('error', (err: any) => {
            const detail =
                err.message ||
                err.code ||
                (err.errors ? err.errors.map((e: any) => e.code || e.message).join(', ') : String(err));
            this.logger.error(`Erreur MQTT : ${detail} (broker = ${url})`);
        });

        this.client.on('message', (topic, payload) => {
            this.handleMessage(topic, payload.toString()).catch((err) => {
                this.logger.error(`Erreur traitement message [${topic}] : ${err.message}`);
            });
        });
    }

    private async handleMessage(topic: string, message: string) {
        const parts = topic.split('/');
        if (parts.length < 3 || parts[0] !== this.mqttRoot) return;

        const deviceId = parts[1];
        const rest = parts.slice(2).join('/');

        // Registre : enregistre les nouveaux devices, met à jour lastSeen
        const goingOffline = rest === 'status' && message !== 'online';
        const device = await this.devices.touch(deviceId, !goingOffline);

        if (rest === 'status') {
            await this.handleStatus(deviceId, message);
            return;
        }

        if (rest === 'commands/ack') {
            const salle = await this.salleRepo.findOne({ where: { deviceId } });
            this.gateway.emitAck(deviceId, message, salle?.institutId ?? null);
            this.logger.log(`[${deviceId}] ACK commande : ${message}`);

            if (message.startsWith('ota:')) {
                await this.devices.handleOtaAck(deviceId, message);
            }
            return;
        }

        if (rest === 'firmware/version') {               // ★ NOUVEAU
            await this.devices.updateFirmwareVersion(deviceId, message);
            return;
        }
        if (rest.startsWith('capteurs/')) {
            // Pas encore lié à une salle → rien à stocker
            if (device.etat !== 'assigne' || !device.salleId) return;
            if (!device.actif) return; // ★ NOUVEAU — device désactivé : ni lecture stockée, ni alerte déclenchée
            await this.handleSensorReading(deviceId, rest.substring('capteurs/'.length), message);
        }
    }

    private async handleStatus(deviceId: string, message: string) {
        const status = message === 'online' ? 'online' : 'offline';
        const salle = await this.salleRepo.findOne({ where: { deviceId } });

        if (salle) {
            salle.deviceStatus = status;
            salle.deviceLastSeen = new Date();
            await this.salleRepo.save(salle);
        }

        this.gateway.emitDeviceStatus(deviceId, status, salle?.id ?? null, salle?.institutId ?? null);
        this.logger.log(`[${deviceId}] statut = ${status}`);
    }

    private async handleSensorReading(deviceId: string, sensorKeyRaw: string, message: string) {
        const valeur = parseFloat(message);
        if (isNaN(valeur)) {
            this.logger.warn(`Valeur non numérique ignorée [${deviceId}/${sensorKeyRaw}] : ${message}`);
            return;
        }

        const salle = await this.salleRepo.findOne({ where: { deviceId } });

        const lecture = this.lectureRepo.create({
            deviceId,
            salleId: salle?.id ?? null,
            capteur: sensorKeyRaw,
            valeur,
        });
        await this.lectureRepo.save(lecture);

        const mappedKey = SENSOR_KEY_MAP[sensorKeyRaw] || sensorKeyRaw.replace('/', '_');

        if (salle) {
            const readings = salle.lastReadings || {};
            readings[mappedKey] = valeur;
            salle.lastReadings = readings;
            salle.deviceLastSeen = new Date();
            if (salle.deviceStatus !== 'online') salle.deviceStatus = 'online';
            await this.salleRepo.save(salle);

            // ★ Vérification TOUJOURS effectuée, contre les seuils globaux
            await this.checkSeuilAlert(salle, mappedKey, valeur);
        }

        this.gateway.emitSensorUpdate({
            deviceId,
            salleId: salle?.id ?? null,
            institutId: salle?.institutId ?? null,
            capteur: sensorKeyRaw,
            valeur,
            timestamp: lecture.timestamp,
        });
    }

    // ============================================================
    // ★ ALERTES : comparaison aux seuils globaux du super admin
    // ============================================================

    private async checkSeuilAlert(salle: Salle, mappedKey: string, valeur: number) {
        const seuil = this.seuils.getFor(mappedKey);   // undefined si capteur inconnu ou désactivé
        if (!seuil || !salle.institutId) return;

        const isOut =
            (seuil.min != null && valeur < seuil.min) ||
            (seuil.max != null && valeur > seuil.max);

        const key = `${salle.deviceId}:${mappedKey}`;
        const state: AlertState = this.alertState.get(key) || { active: false, lastNotifiedAt: 0, alerteId: null };

        if (isOut) {
            const now = Date.now();

            // Nouvelle alerte → on la persiste
            if (!state.active) {
                const a = await this.alertes.creer({
                    institutId: salle.institutId,
                    salleId: salle.id,
                    salleNom: salle.nom,
                    deviceId: salle.deviceId!,
                    capteur: mappedKey,
                    capteurLabel: seuil.label,
                    valeur,
                    seuilMin: seuil.min,
                    seuilMax: seuil.max,
                    unite: seuil.unite,
                });
                state.alerteId = a.id;
            }

            // Notification : à la 1ʳᵉ détection, puis toutes les 15 min tant que ça persiste
            if (!state.active || now - state.lastNotifiedAt >= ALERT_REPEAT_INTERVAL_MS) {
                // → ADMIN de l'institut (temps réel)
                this.notificationsGateway.notifySeuilAlert({
                    institutId: salle.institutId,
                    salleId: salle.id,
                    salleNom: salle.nom,
                    deviceId: salle.deviceId!,
                    capteurLabel: seuil.label,
                    valeur,
                    unit: seuil.unite,
                    seuilMin: seuil.min,
                    seuilMax: seuil.max,
                    alerteId: state.alerteId,
                });
                // → SUPER ADMIN (compteur uniquement)
                this.gateway.emitToSuperAdmin('alerte:count', { institutId: salle.institutId, salleId: salle.id });

                state.lastNotifiedAt = now;
                this.logger.warn(
                    `⚠️ [${salle.nom}] ${seuil.label} = ${valeur}${seuil.unite} (min ${seuil.min ?? '-'} / max ${seuil.max ?? '-'})`,
                );
            }
            state.active = true;
        } else if (state.active) {
            // Retour à la normale → on clôture
            if (state.alerteId) await this.alertes.resoudre(state.alerteId);
            this.gateway.emitToSuperAdmin('alerte:count', { institutId: salle.institutId, salleId: salle.id, resolved: true });
            this.logger.log(`✅ [${salle.nom}] ${seuil.label} revenu dans les seuils (${valeur}${seuil.unite})`);
            state.active = false;
            state.alerteId = null;
        }

        this.alertState.set(key, state);
    }

    // ============================================================
    // COMMANDES
    // ============================================================

    sendCommand(deviceId: string, command: string) {
        if (!this.client || !this.client.connected) {
            this.logger.error('Client MQTT non connecté, commande non envoyée.');
            return { success: false, error: 'MQTT non connecté' };
        }
        const topic = `${this.mqttRoot}/${deviceId}/commands`;
        this.client.publish(topic, command);
        this.logger.log(`Commande envoyée à [${deviceId}] : ${command}`);
        return { success: true, topic, command };
    }

    // ============================================================
    // HISTORIQUE / LECTURE
    // ============================================================

    async getHistorique(deviceId: string, capteur?: string, limit = 100) {
        const query = this.lectureRepo
            .createQueryBuilder('lecture')
            .where('lecture.deviceId = :deviceId', { deviceId })
            .orderBy('lecture.timestamp', 'DESC')
            .limit(limit);
        if (capteur) query.andWhere('lecture.capteur = :capteur', { capteur });
        return (await query.getMany()).reverse();
    }

    async getHistoriqueBySalle(salleId: number, capteur?: string, limit = 100) {
        const query = this.lectureRepo
            .createQueryBuilder('lecture')
            .where('lecture.salleId = :salleId', { salleId })
            .orderBy('lecture.timestamp', 'DESC')
            .limit(limit);
        if (capteur) query.andWhere('lecture.capteur = :capteur', { capteur });
        return (await query.getMany()).reverse();
    }

    async getDevicesConnectes() {
        return this.salleRepo
            .find({ select: ['id', 'nom', 'deviceId', 'deviceStatus', 'deviceLastSeen', 'lastReadings'] })
            .then((salles) => salles.filter((s) => s.deviceId));
    }
}