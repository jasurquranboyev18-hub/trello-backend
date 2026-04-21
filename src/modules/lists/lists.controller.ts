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
import { ListsService } from './lists.service';
import { CreateListDto, UpdateListDto, MoveListDto } from './dto/list.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller({ path: 'lists', version: '1' })
export class ListsController {
  constructor(private readonly listsService: ListsService) {}

  /**
   * POST /api/v1/lists
   * Create a new list inside a board
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateListDto) {
    return this.listsService.create(user.sub, dto);
  }

  /**
   * GET /api/v1/lists?boardId=uuid
   * Get all lists for a board (ordered by position)
   */
  @Get()
  findByBoard(
    @CurrentUser() user: JwtPayload,
    @Query('boardId', ParseUUIDPipe) boardId: string,
  ) {
    return this.listsService.findByBoard(user.sub, boardId);
  }

  /**
   * PATCH /api/v1/lists/:id
   * Update a list's title or archive it
   */
  @Patch(':id')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateListDto,
  ) {
    return this.listsService.update(user.sub, id, dto);
  }

  /**
   * PATCH /api/v1/lists/:id/move
   * Reorder list via drag-and-drop (update position)
   */
  @Patch(':id/move')
  move(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveListDto,
  ) {
    return this.listsService.move(user.sub, id, dto);
  }

  /**
   * DELETE /api/v1/lists/:id
   * Delete a list and all its cards
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.listsService.remove(user.sub, id);
  }
}
