import { Test, TestingModule } from '@nestjs/testing';
import { AiDeviceAuthService } from './ai-device-auth.service';

describe('AiDeviceAuthService', () => {
  let service: AiDeviceAuthService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AiDeviceAuthService],
    }).compile();

    service = module.get<AiDeviceAuthService>(AiDeviceAuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
