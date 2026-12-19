import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { StudiosService } from './studios.service';

@Controller('studios')
export class StudiosController {
  constructor(@Inject(StudiosService) private readonly studiosService: StudiosService) {}

  @Get()
  async listStudios() {
    return this.studiosService.listPublicStudios();
  }

  @Get(':slug')
  async getStudio(@Param('slug') slug: string) {
    return this.studiosService.getPublicStudioBySlug(slug);
  }

  @Get(':slug/slots')
  async getSlots(
    @Param('slug') slug: string,
    @Query('date') date: string,
    @Query('serviceIds') serviceIds?: string,
  ) {
    const ids = serviceIds
      ? serviceIds
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    return this.studiosService.getAvailableSlots({
      rawSlug: slug,
      dateStr: date,
      serviceIds: ids,
    });
  }
}
