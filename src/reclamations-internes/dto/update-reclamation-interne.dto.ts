import { IsEnum, IsString, IsOptional } from 'class-validator';

export class UpdateReclamationInterneDto {
    @IsEnum(['ouverte', 'en_cours', 'resolue', 'rejetee'])
    @IsOptional()
    statut?: string;

    @IsString()
    @IsOptional()
    reponseAdmin?: string;
}