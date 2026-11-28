"use client";

import React, { useState } from "react";
import { Activity, Radio, Shield, Trash2, Wind } from "lucide-react";
import { ClayButton, ClayCard } from "@/components/ui/ClayPrimitives";
import type { RoomType, VentilationType } from "@/types/domain";
import type { WorkspacePayload } from "@/types/workspace";

interface HomeCoachTabProps {
  workspace: WorkspacePayload;
  busy: boolean;
  onApiCall: (url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => Promise<void>;
}

export function HomeCoachTab({ workspace, busy, onApiCall }: HomeCoachTabProps) {
  const [rName, setRName] = useState("");
  const [rType, setRType] = useState<RoomType>("bedroom");
  const [rSize, setRSize] = useState("18");
  const [rVent, setRVent] = useState<VentilationType>("natural_windows");
  const [rCooking, setRCooking] = useState<"none" | "low" | "moderate" | "high">("none");
  const [rPurifier, setRPurifier] = useState(false);

  const [sensorRoomId, setSensorRoomId] = useState(workspace.rooms[0]?.id ?? "");
  const [sensorSource, setSensorSource] = useState<
    "esp32_sensor" | "manual_sensor" | "user_observation"
  >("manual_sensor");
  const [sensorPm25, setSensorPm25] = useState("");
  const [sensorDeviceId, setSensorDeviceId] = useState("");

  const [pRoomId, setPRoomId] = useState(workspace.rooms[0]?.id ?? "");
  const [pModel, setPModel] = useState("");
  const [pFilter, setPFilter] = useState("True HEPA H13");
  const [pInterval, setPInterval] = useState("180");

  return (
    <div className="space-y-6">
      <ClayCard tone="mint" className="flex items-start gap-3">
        <Wind className="w-6 h-6 text-[#276749] shrink-0 mt-1" />
        <div>
          <h2 className="font-display text-lg font-bold">
            Home Air Coach: Source Control, Ventilation &amp; Filtration
          </h2>
          <p className="text-sm text-[#24352D]/90">
            AEROGUARD never pretends outdoor AQI tells us your indoor air. Register rooms for
            tailored guidance, or log an optional ESP32 / indoor PM2.5 reading.
          </p>
        </div>
      </ClayCard>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {workspace.roomGuidance.length === 0 ? (
            <ClayCard tone="ivory">
              <p className="text-sm text-[#52675D]">
                No rooms registered yet. Add your kitchen, living room, or children&apos;s bedroom
                on the right.
              </p>
            </ClayCard>
          ) : (
            workspace.roomGuidance.map((rg) => (
              <ClayCard key={rg.roomId} tone="ivory" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold">{rg.roomName}</h3>
                  <button
                    type="button"
                    aria-label={`Remove ${rg.roomName}`}
                    onClick={() => void onApiCall(`/api/rooms/${rg.roomId}`, "DELETE")}
                    className="p-1.5 rounded-xl hover:bg-[#F7D5D1] text-[#9B2C2C] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="clay-inset px-3.5 py-2 text-xs font-semibold flex items-center gap-2">
                  <Radio className="w-4 h-4 text-[#276749] shrink-0" />
                  <span>{rg.measurementLabel}</span>
                </div>

                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div className="clay-card-sky p-3 space-y-1">
                    <p className="font-bold">Ventilation</p>
                    <p>{rg.ventilationAdvice}</p>
                  </div>
                  <div className="clay-card-amber p-3 space-y-1">
                    <p className="font-bold">Source Control</p>
                    {rg.sourceControlAdvice.map((s, idx) => (
                      <p key={idx}>• {s}</p>
                    ))}
                  </div>
                  <div className="clay-card-mint p-3 space-y-1">
                    <p className="font-bold">Filtration</p>
                    <p>{rg.filtrationAdvice}</p>
                    {rg.purifierMaintenanceNote && (
                      <p className="font-semibold pt-1 text-[#276749]">
                        {rg.purifierMaintenanceNote}
                      </p>
                    )}
                  </div>
                </div>
              </ClayCard>
            ))
          )}
        </div>

        <div className="space-y-4">
          <ClayCard tone="ivory" className="space-y-3">
            <h3 className="font-display text-base font-bold">Add Room</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void onApiCall("/api/rooms", "POST", {
                  name: rName,
                  roomType: rType,
                  sizeSqm: Number(rSize) || 18,
                  ventilationType: rVent,
                  hasWindows: rVent !== "limited",
                  indoorSources: rCooking === "high" ? ["Gas stove"] : [],
                  cookingExposure: rCooking,
                  hasPurifier: rPurifier,
                }).then(() => setRName(""));
              }}
              className="space-y-2.5"
            >
              <input
                aria-label="Room name"
                required
                value={rName}
                onChange={(e) => setRName(e.target.value)}
                placeholder="Room name (e.g., Kids Bedroom)"
                className="w-full clay-inset px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Room type"
                  value={rType}
                  onChange={(e) => setRType(e.target.value as RoomType)}
                  className="clay-inset px-2 py-2 text-xs"
                >
                  <option value="bedroom">Bedroom</option>
                  <option value="living_room">Living room</option>
                  <option value="kitchen">Kitchen</option>
                  <option value="childrens_room">Children&apos;s room</option>
                  <option value="study_room">Study room</option>
                  <option value="other">Other</option>
                </select>
                <input
                  aria-label="Room size in square meters"
                  type="number"
                  value={rSize}
                  onChange={(e) => setRSize(e.target.value)}
                  placeholder="Size m²"
                  className="clay-inset px-2 py-2 text-xs"
                />
              </div>
              <select
                aria-label="Ventilation type"
                value={rVent}
                onChange={(e) => setRVent(e.target.value as VentilationType)}
                className="w-full clay-inset px-2.5 py-2 text-xs"
              >
                <option value="natural_windows">Natural Windows</option>
                <option value="exhaust_fan">Exhaust Fan</option>
                <option value="mechanical_hvac">Filtered HVAC</option>
                <option value="limited">Limited Ventilation</option>
              </select>
              <select
                aria-label="Cooking exposure level"
                value={rCooking}
                onChange={(e) =>
                  setRCooking(e.target.value as "none" | "low" | "moderate" | "high")
                }
                className="w-full clay-inset px-2.5 py-2 text-xs"
              >
                <option value="none">Cooking exposure: None</option>
                <option value="low">Cooking exposure: Low</option>
                <option value="moderate">Cooking exposure: Moderate</option>
                <option value="high">Cooking exposure: High</option>
              </select>
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={rPurifier}
                  onChange={(e) => setRPurifier(e.target.checked)}
                  className="accent-[#276749]"
                />
                Has air purifier
              </label>
              <ClayButton type="submit" size="sm" disabled={busy} className="w-full">
                Save Room
              </ClayButton>
            </form>
          </ClayCard>

          {workspace.rooms.length > 0 && (
            <ClayCard tone="lavender" className="space-y-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#553C9A]" />
                <h3 className="font-display text-base font-bold">
                  Log Indoor Reading (ESP32 / Meter)
                </h3>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void onApiCall("/api/indoor-readings", "POST", {
                    roomId: sensorRoomId || workspace.rooms[0].id,
                    sourceKind: sensorSource,
                    sensorDeviceId: sensorDeviceId || null,
                    pm25: sensorPm25 ? Number(sensorPm25) : null,
                  }).then(() => setSensorPm25(""));
                }}
                className="space-y-2"
              >
                <select
                  aria-label="Room for indoor sensor reading"
                  value={sensorRoomId || workspace.rooms[0].id}
                  onChange={(e) => setSensorRoomId(e.target.value)}
                  className="w-full clay-inset bg-white/80 px-2.5 py-2 text-xs"
                >
                  {workspace.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Indoor measurement source"
                  value={sensorSource}
                  onChange={(e) =>
                    setSensorSource(
                      e.target.value as "esp32_sensor" | "manual_sensor" | "user_observation"
                    )
                  }
                  className="w-full clay-inset bg-white/80 px-2.5 py-2 text-xs"
                >
                  <option value="esp32_sensor">ESP32 PM2.5 Sensor</option>
                  <option value="manual_sensor">Handheld Indoor Meter</option>
                  <option value="user_observation">User Observation</option>
                </select>
                <input
                  aria-label="Optional sensor device ID"
                  value={sensorDeviceId}
                  onChange={(e) => setSensorDeviceId(e.target.value)}
                  placeholder="Device ID (optional, e.g., esp32-lr-01)"
                  className="w-full clay-inset bg-white/80 px-2.5 py-2 text-xs"
                />
                <input
                  aria-label="Measured PM2.5 concentration in micrograms per cubic meter"
                  type="number"
                  step="0.1"
                  required
                  value={sensorPm25}
                  onChange={(e) => setSensorPm25(e.target.value)}
                  placeholder="Measured PM2.5 (µg/m³)"
                  className="w-full clay-inset bg-white/80 px-2.5 py-2 text-xs"
                />
                <ClayButton type="submit" size="sm" disabled={busy} className="w-full">
                  Save Measured Reading
                </ClayButton>
              </form>
            </ClayCard>
          )}

          <ClayCard tone="ivory" className="space-y-3">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#276749]" />
              <h3 className="font-display text-base font-bold">Purifier Filter Companion</h3>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void onApiCall("/api/purifiers", "POST", {
                  roomId: pRoomId || null,
                  modelName: pModel,
                  filterType: pFilter,
                  roomCoverageSqm: 28,
                  installedAt: new Date().toISOString().slice(0, 10),
                  manufacturerIntervalDays: Number(pInterval) || 180,
                }).then(() => setPModel(""));
              }}
              className="space-y-2"
            >
              <input
                aria-label="Purifier model name"
                required
                value={pModel}
                onChange={(e) => setPModel(e.target.value)}
                placeholder="Purifier model"
                className="w-full clay-inset px-2.5 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Filter type"
                  required
                  value={pFilter}
                  onChange={(e) => setPFilter(e.target.value)}
                  placeholder="Filter type"
                  className="clay-inset px-2.5 py-2 text-xs"
                />
                <input
                  aria-label="Filter replacement interval in days"
                  type="number"
                  required
                  value={pInterval}
                  onChange={(e) => setPInterval(e.target.value)}
                  placeholder="Days (manufacturer)"
                  className="clay-inset px-2.5 py-2 text-xs"
                />
              </div>
              {workspace.rooms.length > 0 && (
                <select
                  aria-label="Assign purifier to room"
                  value={pRoomId}
                  onChange={(e) => setPRoomId(e.target.value)}
                  className="w-full clay-inset px-2.5 py-2 text-xs"
                >
                  <option value="">Assign to room (optional)</option>
                  {workspace.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              )}
              <ClayButton
                type="submit"
                size="sm"
                variant="secondary"
                disabled={busy}
                className="w-full"
              >
                Track Filter Schedule
              </ClayButton>
            </form>
          </ClayCard>
        </div>
      </div>
    </div>
  );
}
