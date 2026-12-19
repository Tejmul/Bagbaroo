import 'dotenv/config';
import { writeFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { openApi } from './bootstrap.js';

// Writes openapi.json, from which the frontend generates its typed client.
const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false });
app.setGlobalPrefix('api/v1');
await writeFile('openapi.json', `${JSON.stringify(openApi(app), null, 2)}\n`);
await app.close();
