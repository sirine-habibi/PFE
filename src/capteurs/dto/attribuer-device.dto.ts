import { IsInt, IsPositive } from 'class-validator';

export class AttribuerDeviceDto {
    @IsInt()
    @IsPositive()
    institutId!: number;
}