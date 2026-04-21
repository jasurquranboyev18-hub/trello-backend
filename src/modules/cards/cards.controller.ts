import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { CardsService } from './cards.service';
import {
  CreateCardDto,
  UpdateCardDto,
  MoveCardDto,
  AssignCardDto,
  CardFilterDto,
} from './dto/card.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller({ path: 'cards', version: '1' })
export class CardsController {
  constructor(private readonly cardsService: CardsService) {}

  /**
   * POST /api/v1/cards
   * Create a new card in a list
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateCardDto) {
    return this.cardsService.create(user.sub, dto);
  }

  /**
   * GET /api/v1/cards?listId=uuid&search=...&dueBefore=...
   * Get all cards in a list with optional filters
   */
  @Get()
  findByList(
    @CurrentUser() user: JwtPayload,
    @Query('listId', ParseUUIDPipe) listId: string,
    @Query() filter: CardFilterDto,
  ) {
    return this.cardsService.findByList(user.sub, listId, filter);
  }

  /**
   * GET /api/v1/cards/:id
   * Get a single card with all details
   */
  @Get(':id')
  findOne(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.cardsService.findOne(user.sub, id);
  }

  /**
   * PATCH /api/v1/cards/:id
   * Update card title, description, due date, or archive it
   */
  @Patch(':id')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCardDto,
  ) {
    return this.cardsService.update(user.sub, id, dto);
  }

  /**
   * PATCH /api/v1/cards/:id/move
   * Move card to another list or reorder within the same list
   */
  @Patch(':id/move')
  move(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveCardDto,
  ) {
    return this.cardsService.move(user.sub, id, dto);
  }

  /**
   * POST /api/v1/cards/:id/assign
   * Assign a user to a card
   */
  @Post(':id/assign')
  assign(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignCardDto,
  ) {
    return this.cardsService.assign(user.sub, id, dto);
  }

  /**
   * DELETE /api/v1/cards/:id/assign/:userId
   * Remove a user assignment from a card
   */
  @Delete(':id/assign/:userId')
  unassign(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) assigneeId: string,
  ) {
    return this.cardsService.unassign(user.sub, id, assigneeId);
  }

  /**
   * DELETE /api/v1/cards/:id
   * Permanently delete a card
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.cardsService.remove(user.sub, id);
  }

  /**
   * GET /api/v1/cards/:id/activity
   * Get activity log for a card
   */
  @Get(':id/activity')
  getActivity(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.cardsService.getActivity(user.sub, id, +page, +limit);
  }
}
