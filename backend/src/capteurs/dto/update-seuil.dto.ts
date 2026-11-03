import { IsOptional, IsNumber, IsBoolean } from 'class-validator';
export class UpdateSeuilDto {
    @IsOptional() @IsNumber() min?: number | null;
    @IsOptional() @IsNumber() max?: number | null;
    @IsOptional() @IsBoolean() actif?: boolean;
}