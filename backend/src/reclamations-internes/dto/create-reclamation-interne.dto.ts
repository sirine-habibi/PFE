import { IsString, IsEnum, IsNotEmpty, MinLength } from 'class-validator';

export class CreateReclamationInterneDto {
    @IsString()
    @IsNotEmpty()
    titre!: string;

    @IsString()
    @MinLength(10)
    description!: string;

    @IsEnum(['technique', 'compte', 'materiel', 'autre'])
    categorie!: string;

    @IsEnum(['basse', 'moyenne', 'haute', 'urgente'])
    priorite!: string;
}