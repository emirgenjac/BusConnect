import "reflect-metadata";
import { HttpException } from "@nestjs/common";
import { config } from "dotenv";
import { resolve } from "node:path";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { Request, Response } from "express";
import { AppModule } from "./app.module";
import { TrackingService } from "./tracking/tracking.service";
import type { OsmandInput } from "./tracking/osmand";

config({ path: resolve(process.cwd(), "../../.env") });
config({ path: resolve(process.cwd(), ".env") });

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix("api");

  const tracking = app.get(TrackingService);
  const http = app.getHttpAdapter().getInstance();

  const ingestRoot = async (request: Request, response: Response) => {
    try {
      await tracking.ingestOsmand({
        ...(request.query as OsmandInput),
        ...((request.body ?? {}) as OsmandInput),
      });
      response.status(200).send("OK");
    } catch (error) {
      if (error instanceof HttpException) {
        response.status(error.getStatus()).json(error.getResponse());
        return;
      }
      response.status(500).json({ message: "OsmAnd prijem nije uspio" });
    }
  };

  http.get("/", ingestRoot);
  http.post("/", ingestRoot);

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
}

void bootstrap();
