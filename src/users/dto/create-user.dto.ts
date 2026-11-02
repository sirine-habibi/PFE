import { IsEmail, IsNotEmpty, IsString, Matches, MinLength } from 'class-validator';

export class CreateUserDto {
  @IsNotEmpty()
  @IsString()
  username!: string;

  @IsEmail({}, { message: "Email invalide" })
  email!: string;

  // C'est ici qu'on force le format Tunisien (8 chiffres)
  @IsNotEmpty()
  @Matches(/^[24597]\d{7}$/, {
    message: "Le téléphone doit être un numéro tunisien valide (8 chiffres).",
  })
  telephone!: string;

  @IsNotEmpty()
  @MinLength(6, { message: "Le mot de passe doit faire au moins 6 caractères" })
  password!: string;
}