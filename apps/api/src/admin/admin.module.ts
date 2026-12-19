import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StudiosModule } from '../studios/studios.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [AuthModule, StudiosModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
