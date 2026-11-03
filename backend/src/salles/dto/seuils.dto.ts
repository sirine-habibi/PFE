import { IsNumber, IsOptional } from 'class-validator';

export class SeuilsDto {
    @IsNumber() @IsOptional() tempMin?: number;
    @IsNumber() @IsOptional() tempMax?: number;
    @IsNumber() @IsOptional() humMin?: number;
    @IsNumber() @IsOptional() humMax?: number;
    @IsNumber() @IsOptional() luxMin?: number;
    @IsNumber() @IsOptional() luxMax?: number;
    @IsNumber() @IsOptional() audioMax?: number;
}