import { diskStorage } from 'multer';
import { BadRequestException } from '@nestjs/common';
import { extname } from 'path';

export const multerFirmwareOptions = {
    storage: diskStorage({
        destination: './firmware',
        filename: (req, file, cb) => {
            const version = req.body?.version?.replace(/[^\w.\-]/g, '') || Date.now().toString();
            cb(null, `firmware-${version}.bin`);
        },
    }),
    fileFilter: (req, file, cb) => {
        if (extname(file.originalname).toLowerCase() !== '.bin') {
            return cb(new BadRequestException('Seuls les fichiers .bin sont acceptés.'), false);
        }
        cb(null, true);
    },
    limits: { fileSize: 4 * 1024 * 1024 }, // 4 Mo, ajustez selon vos ESP32
};