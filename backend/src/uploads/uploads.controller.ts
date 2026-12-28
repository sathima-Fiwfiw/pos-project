import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { UploadsService } from './uploads.service.js';

interface UploadProductImageBody {
  dataUrl: string;
  fileName?: string;
}

@ApiTags('uploads')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('product-image')
  uploadProductImage(@Body() body: UploadProductImageBody) {
    if (!body?.dataUrl) {
      throw new BadRequestException('กรุณาส่งข้อมูลรูปภาพ');
    }
    const imageUrl = this.uploadsService.saveProductImageFromDataUrl(
      body.dataUrl,
      body.fileName,
    );
    return { imageUrl };
  }
}
