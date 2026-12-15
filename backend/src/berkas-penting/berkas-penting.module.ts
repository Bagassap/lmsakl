import { Module } from '@nestjs/common';
import { BerkasPentingController } from './berkas-penting.controller';
import { BerkasPentingService } from './berkas-penting.service';

@Module({
  controllers: [BerkasPentingController],
  providers: [BerkasPentingService],
})
export class BerkasPentingModule {}
