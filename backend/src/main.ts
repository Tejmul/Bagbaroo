import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configure } from './bootstrap.js';

try {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true, abortOnError: false });
  const env = await configure(app);
  await app.listen(env.PORT);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Could not start');
  process.exit(1);
}
