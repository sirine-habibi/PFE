import { IsEnum, IsString, IsOptional } from 'class-validator';

export class UpdateReclamationDto {
  @IsEnum(['ouverte', 'en_cours', 'resolue', 'rejetee'])
  @IsOptional()
  statut?: string;

  @IsString()
  @IsOptional()
  reponseSuperAdmin?: string;
}