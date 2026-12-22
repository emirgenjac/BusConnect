import { Body, Controller, Get, Post, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { TrackingService } from "./tracking.service";
import type { OsmandInput } from "./osmand";

@Controller("tracking")
export class TrackingController {
  constructor(private readonly tracking: TrackingService) {}

  @Get("osmand")
  async osmandGet(@Query() query: OsmandInput, @Res() response: Response) {
    await this.tracking.ingestOsmand(query);
    response.status(200).send("OK");
  }

  @Post("osmand")
  async osmandPost(
    @Query() query: OsmandInput,
    @Body() body: OsmandInput,
    @Res() response: Response,
  ) {
    await this.tracking.ingestOsmand({ ...query, ...body });
    response.status(200).send("OK");
  }

  @Get("latest")
  latest() {
    return this.tracking.latest();
  }
}
