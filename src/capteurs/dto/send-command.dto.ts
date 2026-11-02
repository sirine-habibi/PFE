

import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class SendCommandDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(64)
    command!: string; // ex: "ping", "restart"
}