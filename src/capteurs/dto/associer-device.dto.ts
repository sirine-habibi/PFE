
import { IsInt, IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class AssocierDeviceDto {
    @IsInt()
    salleId!: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(31)
    deviceId!: string;
}