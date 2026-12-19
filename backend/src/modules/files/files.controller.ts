import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import type { Actor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam, UrlDto } from '../../common/dto/common.dto.js';
import { CreateUploadDto, FileDto, UploadSlotDto } from './files.dto.js';
import { FilesService } from './files.service.js';

@Controller('files')
@Roles('user', 'vendor', 'admin')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Post('upload-url')
  createUpload(@CurrentActor() actor: Actor, @Body() body: CreateUploadDto): Promise<UploadSlotDto> {
    return this.files.createUpload(actor, body);
  }

  @Post(':id/complete')
  @HttpCode(200)
  complete(@CurrentActor() actor: Actor, @Param() { id }: IdParam): Promise<FileDto> {
    return this.files.complete(actor, id);
  }

  @Get(':id/url')
  async url(@CurrentActor() actor: Actor, @Param() { id }: IdParam): Promise<UrlDto> {
    return { url: await this.files.url(actor, id) };
  }
}
