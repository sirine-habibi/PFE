import { IsString, IsNotEmpty, Matches, IsOptional, MaxLength } from 'class-validator';

export class UploadFirmwareDto {
    @IsString()
    @IsNotEmpty()
    @Matches(/^[\w.\-]+$/, { message: 'Version invalide (lettres, chiffres, points, tirets uniquement).' })
    version!: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    notes?: string;
}