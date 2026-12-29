import { Module } from '@nestjs/common';
import { SkillLabService } from './skill-lab.service';
import { SkillLabController } from './skill-lab.controller';

@Module({
  controllers: [SkillLabController],
  providers: [SkillLabService],
  exports: [SkillLabService],
})
export class SkillLabModule {}
