import { IsString, IsEmail, IsNumber, MinLength, IsOptional } from 'class-validator';

export class CreateAdminDto {
    @IsString()
    @MinLength(2)
    nom!: string;

    @IsEmail()
    email!: string;

    @IsString()
    @MinLength(8)
    telephone!: string;

    @IsNumber()
    institutId!: number;
}