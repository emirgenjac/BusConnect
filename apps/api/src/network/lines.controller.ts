import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { Roles } from "../auth/roles.decorator";
import { RolesGuard } from "../auth/roles.guard";
import { LinesService, type LineWrite } from "./lines.service";

@Controller("lines")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles("admin", "dispatcher")
export class LinesController {
  constructor(private readonly lines: LinesService) {}

  @Get()
  list() {
    return this.lines.list();
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return this.lines.get(id);
  }

  @Post()
  create(@Body() body: LineWrite) {
    return this.lines.create(body);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: LineWrite) {
    return this.lines.update(id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.lines.remove(id);
  }
}
