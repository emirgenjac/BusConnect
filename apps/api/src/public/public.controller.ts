import { Controller, Get, Query } from "@nestjs/common";
import { PublicService } from "./public.service";

@Controller("public")
export class PublicController {
  constructor(private readonly publicApi: PublicService) {}

  @Get("lines")
  listLines() {
    return this.publicApi.listLines();
  }

  @Get("stops")
  listStops() {
    return this.publicApi.listStops();
  }

  @Get("active-buses")
  listActiveBuses() {
    return this.publicApi.listActiveBuses();
  }

  @Get("departures")
  listDepartures(
    @Query("date") date?: string,
    @Query("lineId") lineId?: string,
    @Query("stopId") stopId?: string,
  ) {
    return this.publicApi.listDepartures({ date, lineId, stopId });
  }
}
