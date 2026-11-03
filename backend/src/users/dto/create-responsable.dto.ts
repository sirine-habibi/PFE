import { IsEmail, IsNotEmpty, IsOptional, IsString, IsNumber } from 'class-validator';

export class CreateResponsableDto {
  @IsString()
  @IsNotEmpty()
  nom!: string;

  @IsString()
  @IsNotEmpty()
  prenom!: string;

  @IsEmail()
  @IsNotEmpty()
  emailPersonnel!: string;

  @IsString()
  @IsOptional()
  telephone?: string;

  @IsNumber()
  @IsNotEmpty()
  departementId!: number; 

  @IsNumber()
@IsNotEmpty()
institutId!: number; 
}