-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('admin', 'dispatcher', 'driver');

-- CreateEnum
CREATE TYPE "DepartureStatus" AS ENUM ('scheduled', 'cancelled');

-- CreateEnum
CREATE TYPE "TripStatus" AS ENUM ('scheduled', 'active', 'completed', 'cancelled');

-- AlterTable
ALTER TABLE "buses" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "capacity" INTEGER,
ADD COLUMN "notes" TEXT,
ADD COLUMN "plate" TEXT;

UPDATE "buses" SET "plate" = "code", "capacity" = 40 WHERE "plate" IS NULL;

ALTER TABLE "buses" ALTER COLUMN "capacity" SET NOT NULL,
ALTER COLUMN "plate" SET NOT NULL;

-- AlterTable
ALTER TABLE "positions" ADD COLUMN "trip_id" UUID;

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "drivers" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "phone" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "drivers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lines" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "directions" (
    "id" UUID NOT NULL,
    "line_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "directions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stops" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,

    CONSTRAINT "stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "direction_stops" (
    "id" UUID NOT NULL,
    "direction_id" UUID NOT NULL,
    "stop_id" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,

    CONSTRAINT "direction_stops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planned_departures" (
    "id" UUID NOT NULL,
    "direction_id" UUID NOT NULL,
    "service_date" DATE NOT NULL,
    "planned_start" TIMESTAMPTZ(6) NOT NULL,
    "planned_end" TIMESTAMPTZ(6) NOT NULL,
    "status" "DepartureStatus" NOT NULL DEFAULT 'scheduled',

    CONSTRAINT "planned_departures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planned_stop_times" (
    "id" UUID NOT NULL,
    "planned_departure_id" UUID NOT NULL,
    "direction_stop_id" UUID NOT NULL,
    "planned_time" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "planned_stop_times_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assignments" (
    "id" UUID NOT NULL,
    "planned_departure_id" UUID NOT NULL,
    "bus_id" UUID NOT NULL,
    "driver_id" UUID NOT NULL,
    "assigned_by" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trips" (
    "id" UUID NOT NULL,
    "planned_departure_id" UUID NOT NULL,
    "status" "TripStatus" NOT NULL DEFAULT 'scheduled',
    "started_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),
    "departure_delay_seconds" INTEGER,

    CONSTRAINT "trips_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "drivers_user_id_key" ON "drivers"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "drivers_code_key" ON "drivers"("code");

-- CreateIndex
CREATE UNIQUE INDEX "lines_code_key" ON "lines"("code");

-- CreateIndex
CREATE UNIQUE INDEX "stops_code_key" ON "stops"("code");

-- CreateIndex
CREATE UNIQUE INDEX "direction_stops_direction_id_sequence_key" ON "direction_stops"("direction_id", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "direction_stops_direction_id_stop_id_key" ON "direction_stops"("direction_id", "stop_id");

-- CreateIndex
CREATE UNIQUE INDEX "planned_stop_times_planned_departure_id_direction_stop_id_key" ON "planned_stop_times"("planned_departure_id", "direction_stop_id");

-- CreateIndex
CREATE UNIQUE INDEX "assignments_planned_departure_id_key" ON "assignments"("planned_departure_id");

-- CreateIndex
CREATE UNIQUE INDEX "trips_planned_departure_id_key" ON "trips"("planned_departure_id");

-- CreateIndex
CREATE UNIQUE INDEX "buses_plate_key" ON "buses"("plate");

-- CreateIndex
CREATE INDEX "positions_trip_id_recorded_at_idx" ON "positions"("trip_id", "recorded_at");

-- AddForeignKey
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "directions" ADD CONSTRAINT "directions_line_id_fkey" FOREIGN KEY ("line_id") REFERENCES "lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direction_stops" ADD CONSTRAINT "direction_stops_direction_id_fkey" FOREIGN KEY ("direction_id") REFERENCES "directions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "direction_stops" ADD CONSTRAINT "direction_stops_stop_id_fkey" FOREIGN KEY ("stop_id") REFERENCES "stops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_departures" ADD CONSTRAINT "planned_departures_direction_id_fkey" FOREIGN KEY ("direction_id") REFERENCES "directions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_stop_times" ADD CONSTRAINT "planned_stop_times_planned_departure_id_fkey" FOREIGN KEY ("planned_departure_id") REFERENCES "planned_departures"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "planned_stop_times" ADD CONSTRAINT "planned_stop_times_direction_stop_id_fkey" FOREIGN KEY ("direction_stop_id") REFERENCES "direction_stops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_planned_departure_id_fkey" FOREIGN KEY ("planned_departure_id") REFERENCES "planned_departures"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_bus_id_fkey" FOREIGN KEY ("bus_id") REFERENCES "buses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_driver_id_fkey" FOREIGN KEY ("driver_id") REFERENCES "drivers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trips" ADD CONSTRAINT "trips_planned_departure_id_fkey" FOREIGN KEY ("planned_departure_id") REFERENCES "planned_departures"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "positions" ADD CONSTRAINT "positions_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE SET NULL ON UPDATE CASCADE;
