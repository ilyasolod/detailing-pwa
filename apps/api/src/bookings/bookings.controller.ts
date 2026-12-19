import { Body, Controller, Inject, Param, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { Request } from 'express';
import { extractVerifiedClientIp } from '../security/client-ip.util';
import {
  BookingsService,
  type BodyClass,
  type SegmentClass,
} from './bookings.service';

export class CreateBookingDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(15)
  @IsUUID('4', { each: true })
  serviceIds!: string[];

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  clientName!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(28)
  clientPhone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  carMake?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  carModel?: string;

  @IsOptional()
  @IsIn(['sedan', 'compact_suv', 'large_suv', 'xxl_minivan'])
  bodyClass?: BodyClass;

  @IsOptional()
  @IsIn(['standard', 'premium'])
  segmentClass?: SegmentClass;

  @IsString()
  @MaxLength(64)
  startsAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  comment?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  idempotencyKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  website?: string;
}

@Controller('studios/:slug/bookings')
export class BookingsController {
  constructor(
    @Inject(BookingsService) private readonly bookingsService: BookingsService,
  ) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  async create(
    @Param('slug') slug: string,
    @Body() dto: CreateBookingDto,
    @Req() req: Request,
  ) {
    const clientIp = extractVerifiedClientIp(req);
    return this.bookingsService.createPublicBooking({
      rawSlug: slug,
      serviceIds: dto.serviceIds,
      clientName: dto.clientName,
      clientPhone: dto.clientPhone,
      carMake: dto.carMake,
      carModel: dto.carModel,
      bodyClass: dto.bodyClass,
      segmentClass: dto.segmentClass,
      startsAt: dto.startsAt,
      comment: dto.comment,
      idempotencyKey: dto.idempotencyKey,
      website: dto.website,
      clientIp,
    });
  }
}
