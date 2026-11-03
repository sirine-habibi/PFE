import {
    IsString,
    IsEmail,
    IsOptional,
    Length,
    IsNumber,
} from 'class-validator';

export class UpdateUserDto {
    @IsOptional()
    @IsString()
    @Length(2, 50)
    nom?: string;

    @IsOptional()
    @IsString()
    @Length(2, 50)
    prenom?: string;

    @IsOptional()
    @IsEmail()
    emailPersonnel?: string;

    @IsOptional()
    @IsString()
    @Length(8, 15)
    telephone?: string;

    @IsOptional()
    @IsNumber()
    institutId?: number;
}