import { Controller, Get, Param } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.guard';
import { RemindersService } from './reminders.service';

@Controller('opportunities/:opportunityId/reminders')
export class RemindersController {
  constructor(private readonly remindersService: RemindersService) {}

  @Get()
  async getReminders(@CurrentUser() user: AuthenticatedUser, @Param('opportunityId') opportunityId: string) {
    return this.remindersService.getReminders(user.id, opportunityId);
  }
}

@Controller('reminders')
export class GlobalRemindersController {
  constructor(private readonly remindersService: RemindersService) {}

  @Get()
  async getAllReminders(@CurrentUser() user: AuthenticatedUser) {
    return this.remindersService.getReminders(user.id);
  }
}
