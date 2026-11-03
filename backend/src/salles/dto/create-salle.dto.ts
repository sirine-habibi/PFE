import { IsString, IsNotEmpty, IsInt, IsOptional, MaxLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { SeuilsDto } from './seuils.dto';

export class CreateSalleDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    nom!: string;

    @IsInt()
    @Type(() => Number)
    capacite!: number;

    @IsString()
    @IsOptional()
    type?: string;

    @IsString()
    @IsOptional()
    description?: string;

    @IsInt()
    @Type(() => Number)
    @IsOptional()
    camera_id?: number;

    @IsInt()
    @Type(() => Number)
    institutId!: number;

    @IsString()
    @IsOptional()
    @MaxLength(31)
    deviceId?: string | null;

    @ValidateNested()
    @Type(() => SeuilsDto)
    @IsOptional()
    seuils?: SeuilsDto;
}