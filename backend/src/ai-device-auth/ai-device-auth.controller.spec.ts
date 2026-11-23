import { Test, TestingModule } from '@nestjs/testing';
import { AiDeviceAuthController } from './ai-device-auth.controller';

describe('AiDeviceAuthController', () => {
  let controller: AiDeviceAuthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiDeviceAuthController],
    }).compile();

    controller = module.get<AiDeviceAuthController>(AiDeviceAuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
