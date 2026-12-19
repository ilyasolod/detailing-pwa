import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { TenantGuard } from '../auth/tenant.guard';
import { AdminService } from './admin.service';

type TenantRequest = Request & {
  tenant: { companyId: string; companySlug: string; role: 'owner' | 'admin' };
};

export class UpdateStatusDto {
  @IsIn(['pending', 'confirmed', 'completed', 'cancelled'])
  status!: 'pending' | 'confirmed' | 'completed' | 'cancelled';
}

export class RescheduleDto {
  @IsString()
  @MaxLength(64)
  startsAt!: string;
}

export class ManualBookingDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  clientName!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(28)
  clientPhone!: string;

  @IsString()
  @MaxLength(60)
  carMake!: string;

  @IsString()
  @MaxLength(60)
  carModel!: string;

  @IsString()
  @MaxLength(120)
  serviceName!: string;

  @IsInt()
  @Min(0)
  @Max(50_000_000)
  totalPrice!: number;

  @IsString()
  @MaxLength(64)
  startsAt!: string;

  @IsString()
  @MaxLength(64)
  endsAt!: string;
}

export class SaveServiceDto {
  @IsString()
  @MinLength(2)
  @MaxLength(140)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsInt()
  @Min(0)
  @Max(50_000_000)
  priceFrom!: number;

  @IsInt()
  @Min(15)
  @Max(1440)
  durationMinutes!: number;

  @IsOptional()
  @IsBoolean()
  isFixed?: boolean;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class AddPhotoDto {
  @IsString()
  @MaxLength(500)
  imageUrl!: string;
}

export class CreateBlockDto {
  @IsString()
  @MaxLength(64)
  startsAt!: string;

  @IsString()
  @MaxLength(64)
  endsAt!: string;

  @IsString()
  @MaxLength(200)
  reason!: string;
}

export class UpdateScheduleDto {
  @IsArray()
  days!: Array<{
    weekday: number;
    is_working: boolean;
    opening_time: string;
    closing_time: string;
  }>;
}

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  address?: string;

  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(28)
  whatsappNumber?: string;

  @IsOptional()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  primaryColor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  boxesCount?: number;
}

@UseGuards(JwtAuthGuard, TenantGuard)
@Controller('admin/:slug')
export class AdminController {
  constructor(@Inject(AdminService) private readonly adminService: AdminService) {}

  @Get('dashboard')
  async getDashboard(@Req() req: TenantRequest) {
    return this.adminService.getDashboardData(req.tenant.companyId);
  }

  @Patch('bookings/:bookingId/status')
  async updateBookingStatus(
    @Req() req: TenantRequest,
    @Param('bookingId', new ParseUUIDPipe()) bookingId: string,
    @Body() dto: UpdateStatusDto,
  ) {
    return this.adminService.updateBookingStatus({
      companyId: req.tenant.companyId,
      bookingId,
      status: dto.status,
    });
  }

  @Patch('bookings/:bookingId/reschedule')
  async rescheduleBooking(
    @Req() req: TenantRequest,
    @Param('bookingId', new ParseUUIDPipe()) bookingId: string,
    @Body() dto: RescheduleDto,
  ) {
    return this.adminService.rescheduleBooking({
      companyId: req.tenant.companyId,
      bookingId,
      newStartsAt: dto.startsAt,
    });
  }

  @Post('bookings/manual')
  async createManualBooking(
    @Req() req: TenantRequest,
    @Body() dto: ManualBookingDto,
  ) {
    return this.adminService.createManualBooking({
      companyId: req.tenant.companyId,
      companySlug: req.tenant.companySlug,
      ...dto,
    });
  }

  @Post('services')
  async createService(@Req() req: TenantRequest, @Body() dto: SaveServiceDto) {
    return this.adminService.saveService({
      companyId: req.tenant.companyId,
      name: dto.name,
      description: dto.description || '',
      priceFrom: dto.priceFrom,
      durationMinutes: dto.durationMinutes,
      isFixed: Boolean(dto.isFixed),
      active: dto.active ?? true,
    });
  }

  @Patch('services/:serviceId')
  async updateService(
    @Req() req: TenantRequest,
    @Param('serviceId', new ParseUUIDPipe()) serviceId: string,
    @Body() dto: SaveServiceDto,
  ) {
    return this.adminService.saveService({
      companyId: req.tenant.companyId,
      serviceId,
      name: dto.name,
      description: dto.description || '',
      priceFrom: dto.priceFrom,
      durationMinutes: dto.durationMinutes,
      isFixed: Boolean(dto.isFixed),
      active: dto.active ?? true,
    });
  }

  @Delete('services/:serviceId')
  async deleteService(
    @Req() req: TenantRequest,
    @Param('serviceId', new ParseUUIDPipe()) serviceId: string,
  ) {
    return this.adminService.deleteService(req.tenant.companyId, serviceId);
  }

  @Post('photos')
  async addPhoto(@Req() req: TenantRequest, @Body() dto: AddPhotoDto) {
    return this.adminService.addPhoto(req.tenant.companyId, dto.imageUrl);
  }

  @Delete('photos/:photoId')
  async deletePhoto(
    @Req() req: TenantRequest,
    @Param('photoId', new ParseUUIDPipe()) photoId: string,
  ) {
    return this.adminService.deletePhoto(req.tenant.companyId, photoId);
  }

  @Post('blocks')
  async createBlock(@Req() req: TenantRequest, @Body() dto: CreateBlockDto) {
    return this.adminService.createBlockedInterval({
      companyId: req.tenant.companyId,
      startsAt: dto.startsAt,
      endsAt: dto.endsAt,
      reason: dto.reason,
    });
  }

  @Delete('blocks/:blockId')
  async deleteBlock(
    @Req() req: TenantRequest,
    @Param('blockId', new ParseUUIDPipe()) blockId: string,
  ) {
    return this.adminService.deleteBlockedInterval(req.tenant.companyId, blockId);
  }

  @Put('schedule')
  async updateSchedule(
    @Req() req: TenantRequest,
    @Body() dto: UpdateScheduleDto,
  ) {
    return this.adminService.updateSchedule(req.tenant.companyId, dto.days);
  }

  @Patch('settings')
  async updateSettings(
    @Req() req: TenantRequest,
    @Body() dto: UpdateSettingsDto,
  ) {
    return this.adminService.updateSettings(req.tenant.companyId, dto);
  }
}
