import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('debe indicar que la API está en línea', () => {
      expect(appController.getHello()).toBe('coursehub-api está en linea');
    });
  });

  describe('health', () => {
    it('debe exponer estado de salud', () => {
      expect(appController.getHealth()).toEqual(
        expect.objectContaining({
          status: 'ok',
          service: 'coursehub-api',
          timestamp: expect.any(String),
        }),
      );
    });
  });
});
