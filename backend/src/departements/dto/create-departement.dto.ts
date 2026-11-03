import { IsNotEmpty, IsNumber, IsString, IsOptional } from 'class-validator';

export class CreateDepartementDto {
  @IsString()
  @IsNotEmpty()
  nom!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @IsNotEmpty()
  institutId!: number;
}