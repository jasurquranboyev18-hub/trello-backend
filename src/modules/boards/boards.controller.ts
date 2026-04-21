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
import { BoardsService } from './boards.service';
import { CreateBoardDto, UpdateBoardDto, BoardFilterDto } from './dto/board.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller({ path: 'boards', version: '1' })
export class BoardsController {
  constructor(private readonly boardsService: BoardsService) {}

  /**
   * POST /api/v1/boards
   * Create a new board
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateBoardDto) {
    return this.boardsService.create(user.sub, dto);
  }

  /**
   * GET /api/v1/boards
   * List boards owned by the current user (paginated)
   */
  @Get()
  findAll(@CurrentUser() user: JwtPayload, @Query() filter: BoardFilterDto) {
    return this.boardsService.findAll(user.sub, filter);
  }

  /**
   * GET /api/v1/boards/:id
   * Get a single board with all lists and cards
   */
  @Get(':id')
  findOne(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.boardsService.findOne(user.sub, id);
  }

  /**
   * PATCH /api/v1/boards/:id
   * Update board title, description, color, or archive it
   */
  @Patch(':id')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBoardDto,
  ) {
    return this.boardsService.update(user.sub, id, dto);
  }

  /**
   * DELETE /api/v1/boards/:id
   * Permanently delete a board (cascades to lists and cards)
   */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.boardsService.remove(user.sub, id);
  }

  /**
   * GET /api/v1/boards/:id/activity
   * Get board activity log
   */
  @Get(':id/activity')
  getActivity(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.boardsService.getActivity(user.sub, id, +page, +limit);
  }
}
